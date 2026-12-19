-- Nuva · Migración 0001 · Núcleo: perfiles, comunidades, membresías, invitaciones.
-- Principios: RLS en todo, el cliente NO escribe membresías/invitaciones directamente
-- (solo mediante funciones SECURITY DEFINER), códigos de invitación guardados como hash,
-- dinero/fechas/IDs según convenciones (UUID, timestamptz UTC).
-- Requiere el esquema `auth` de Supabase (auth.users, auth.uid()).

-- ───────────────────────── Tipos ─────────────────────────
create type public.community_type as enum
  ('building', 'condominium', 'tower', 'village', 'neighborhood', 'residential_complex', 'other');
create type public.community_status as enum ('draft', 'active', 'suspended', 'archived');
create type public.membership_status as enum
  ('pending', 'active', 'rejected', 'suspended', 'revoked', 'expired');
create type public.membership_role as enum ('member', 'leader', 'admin');

-- ───────────────────────── Tablas ─────────────────────────
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default '' check (char_length(display_name) <= 60),
  avatar_path   text,
  locale        text not null default 'es-CL',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Administradores de plataforma (equipo Nuva). Solo editable con service_role / migraciones.
create table public.platform_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.communities (
  id                uuid primary key default gen_random_uuid(),
  parent_id         uuid references public.communities (id) on delete restrict,
  name              text not null check (char_length(name) between 2 and 80),
  type              public.community_type not null default 'building',
  country           char(2) not null default 'CL',      -- ISO 3166-1 alpha-2
  region            text,
  city              text,
  timezone          text not null default 'America/Santiago',
  currency          char(3) not null default 'CLP',     -- ISO 4217
  description       text check (char_length(description) <= 500),
  cover_path        text,
  status            public.community_status not null default 'draft',
  requires_approval boolean not null default false,     -- D12: auto-aprobación por defecto
  plan              text not null default 'free'
                    check (plan in ('free', 'tier_50', 'tier_150', 'tier_300', 'tier_300_plus')),
  unit_count        integer check (unit_count is null or unit_count > 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index communities_parent_idx on public.communities (parent_id);

create table public.memberships (
  id            uuid primary key default gen_random_uuid(),
  community_id  uuid not null references public.communities (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  role          public.membership_role not null default 'member',
  status        public.membership_status not null,
  invite_id     uuid,
  requested_at  timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    uuid references auth.users (id) on delete set null,
  ended_at      timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (community_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id, status);
create index memberships_community_idx on public.memberships (community_id, status);

create table public.community_invites (
  id            uuid primary key default gen_random_uuid(),
  community_id  uuid not null references public.communities (id) on delete cascade,
  code_hash     text not null unique,                    -- sha256 hex del código normalizado
  label         text check (char_length(label) <= 60),
  expires_at    timestamptz not null,
  max_uses      integer not null check (max_uses between 1 and 1000),
  uses          integer not null default 0 check (uses >= 0),
  revoked_at    timestamptz,
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  check (uses <= max_uses)
);
create index community_invites_community_idx on public.community_invites (community_id);

alter table public.memberships
  add constraint memberships_invite_fk
  foreign key (invite_id) references public.community_invites (id) on delete set null;

-- Intentos de canje (anti fuerza bruta). Solo escribe/lee la función.
create table public.invite_attempts (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);
create index invite_attempts_user_idx on public.invite_attempts (user_id, attempted_at desc);

create table public.audit_logs (
  id            bigint generated always as identity primary key,
  actor_id      uuid references auth.users (id) on delete set null,
  action        text not null,
  entity_type   text not null,
  entity_id     uuid,
  community_id  uuid references public.communities (id) on delete set null,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index audit_logs_community_idx on public.audit_logs (community_id, created_at desc);

-- ───────────────────────── updated_at ─────────────────────────
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger communities_updated before update on public.communities
  for each row execute function public.set_updated_at();
create trigger memberships_updated before update on public.memberships
  for each row execute function public.set_updated_at();

-- Perfil automático al crear un usuario de Auth.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── Funciones auxiliares (para RLS) ─────────────────────────
-- SECURITY DEFINER para consultar memberships sin recursión de RLS.
create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create function public.is_active_member(p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.community_id = p_community and m.user_id = auth.uid()
      and m.status = 'active' and c.status = 'active');
$$;

create function public.has_community_role(p_community uuid, p_roles public.membership_role[])
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.community_id = p_community and m.user_id = auth.uid()
      and m.status = 'active' and c.status = 'active' and m.role = any (p_roles));
$$;

-- ¿Comparte el usuario actual una comunidad activa con otro usuario?
create function public.shares_community_with(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.memberships a
    join public.memberships b on b.community_id = a.community_id
    join public.communities c on c.id = a.community_id
    where a.user_id = auth.uid() and a.status = 'active'
      and b.user_id = p_other and b.status = 'active' and c.status = 'active');
$$;

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.communities enable row level security;
alter table public.memberships enable row level security;
alter table public.community_invites enable row level security;
alter table public.invite_attempts enable row level security;
alter table public.audit_logs enable row level security;

-- Privilegios base: nada por defecto; se concede lo mínimo.
revoke all on public.profiles, public.platform_admins, public.communities,
  public.memberships, public.community_invites, public.invite_attempts,
  public.audit_logs from anon, authenticated;

grant select on public.profiles, public.communities, public.memberships,
  public.community_invites to authenticated;
-- Perfil: el usuario solo edita su nombre, avatar y idioma.
grant update (display_name, avatar_path, locale) on public.profiles to authenticated;
-- Comunidad: admins de comunidad solo editan campos no sensibles (ver política).
grant update (description, cover_path, requires_approval) on public.communities to authenticated;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_community_with(id) or public.is_platform_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- communities: visibles con membresía activa o pendiente (para ver el nombre al solicitar acceso)
create policy communities_select on public.communities for select to authenticated
  using (
    public.is_platform_admin()
    or exists (select 1 from public.memberships m
               where m.community_id = communities.id and m.user_id = auth.uid()
                 and m.status in ('active', 'pending'))
  );
create policy communities_update_admin on public.communities for update to authenticated
  using (public.has_community_role(id, array['admin']::public.membership_role[]))
  with check (public.has_community_role(id, array['admin']::public.membership_role[]));

-- memberships: la propia, y las de comunidades donde se es líder/admin activo.
create policy memberships_select on public.memberships for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_community_role(community_id, array['leader', 'admin']::public.membership_role[])
    or public.is_platform_admin()
  );
-- (sin políticas de insert/update/delete: todo cambio pasa por funciones definer)

-- invitaciones: visibles solo para líderes/admins de la comunidad (el hash no revela el código)
create policy invites_select on public.community_invites for select to authenticated
  using (
    public.has_community_role(community_id, array['leader', 'admin']::public.membership_role[])
    or public.is_platform_admin()
  );
-- invite_attempts, audit_logs, platform_admins: RLS activa sin políticas = nadie del cliente.

-- ───────────────────────── Funciones de negocio (RPC) ─────────────────────────
create function public.normalize_invite_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

create function public.hash_invite_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(public.normalize_invite_code(p_code), 'UTF8')), 'hex');
$$;

-- Crea un código de invitación. Devuelve el código en claro UNA sola vez.
create function public.create_invite(
  p_community uuid,
  p_ttl_hours integer default 168,
  p_max_uses integer default 50,
  p_label text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  v_raw  text;
  v_id   uuid;
  v_exp  timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not (public.has_community_role(p_community, array['leader', 'admin']::public.membership_role[])
          or public.is_platform_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_ttl_hours not between 1 and 24 * 90 then raise exception 'invalid_ttl' using errcode = '22023'; end if;
  if p_max_uses not between 1 and 1000 then raise exception 'invalid_max_uses' using errcode = '22023'; end if;

  v_raw  := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  v_code := substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4) || '-' || substr(v_raw, 9, 4);
  v_exp  := now() + make_interval(hours => p_ttl_hours);

  insert into public.community_invites (community_id, code_hash, label, expires_at, max_uses, created_by)
  values (p_community, public.hash_invite_code(v_code), p_label, v_exp, p_max_uses, auth.uid())
  returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id)
  values (auth.uid(), 'invite.created', 'community_invite', v_id, p_community);

  return jsonb_build_object('invite_id', v_id, 'code', v_code, 'expires_at', v_exp);
end $$;

create function public.revoke_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_comm uuid;
begin
  select community_id into v_comm from public.community_invites where id = p_invite;
  if v_comm is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not (public.has_community_role(v_comm, array['leader', 'admin']::public.membership_role[])
          or public.is_platform_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.community_invites set revoked_at = now() where id = p_invite and revoked_at is null;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id)
  values (auth.uid(), 'invite.revoked', 'community_invite', p_invite, v_comm);
end $$;

-- Canje de código. Idempotente para quien ya es miembro. Anti fuerza bruta: 5 fallos / 15 min.
-- OJO: los errores de negocio se DEVUELVEN como {error: ...} (no se lanzan) porque una excepción
-- haría rollback del registro del intento fallido en invite_attempts.
create function public.redeem_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid      uuid := auth.uid();
  v_hash     text;
  v_inv      public.community_invites;
  v_comm     public.communities;
  v_mem      public.memberships;
  v_status   public.membership_status;
  v_failures integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select count(*) into v_failures from public.invite_attempts
   where user_id = v_uid and success = false and attempted_at > now() - interval '15 minutes';
  if v_failures >= 5 then raise exception 'too_many_attempts' using errcode = '54000'; end if;

  v_hash := public.hash_invite_code(p_code);

  select * into v_inv from public.community_invites
   where code_hash = v_hash for update;

  if v_inv.id is null or v_inv.revoked_at is not null
     or v_inv.expires_at <= now() or v_inv.uses >= v_inv.max_uses then
    -- Si ya es miembro de la comunidad del código, es un reintento inofensivo.
    if v_inv.id is not null then
      select * into v_mem from public.memberships
       where community_id = v_inv.community_id and user_id = v_uid;
      if v_mem.id is not null and v_mem.status in ('active', 'pending') then
        return jsonb_build_object('membership_id', v_mem.id, 'community_id', v_mem.community_id,
                                  'status', v_mem.status);
      end if;
    end if;
    insert into public.invite_attempts (user_id, success) values (v_uid, false);
    return jsonb_build_object('error', 'invalid_invite');
  end if;

  select * into v_comm from public.communities where id = v_inv.community_id;
  if v_comm.status <> 'active' then
    insert into public.invite_attempts (user_id, success) values (v_uid, false);
    return jsonb_build_object('error', 'invalid_invite');
  end if;

  select * into v_mem from public.memberships
   where community_id = v_inv.community_id and user_id = v_uid for update;

  if v_mem.id is not null then
    if v_mem.status in ('active', 'pending') then
      return jsonb_build_object('membership_id', v_mem.id, 'community_id', v_mem.community_id,
                                'status', v_mem.status);
    elsif v_mem.status in ('rejected', 'suspended', 'revoked') then
      -- No se puede reingresar con código: requiere decisión humana.
      insert into public.invite_attempts (user_id, success) values (v_uid, false);
      return jsonb_build_object('error', 'membership_blocked');
    end if;
  end if;

  v_status := case when v_comm.requires_approval then 'pending' else 'active' end;

  if v_mem.id is null then
    insert into public.memberships (community_id, user_id, role, status, invite_id, decided_at)
    values (v_comm.id, v_uid, 'member', v_status, v_inv.id,
            case when v_status = 'active' then now() end)
    returning * into v_mem;
  else  -- estaba 'expired': se reactiva
    update public.memberships
       set status = v_status, invite_id = v_inv.id, requested_at = now(), ended_at = null,
           decided_at = case when v_status = 'active' then now() end, decided_by = null
     where id = v_mem.id
    returning * into v_mem;
  end if;

  update public.community_invites set uses = uses + 1 where id = v_inv.id;
  insert into public.invite_attempts (user_id, success) values (v_uid, true);
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id, metadata)
  values (v_uid, 'membership.requested', 'membership', v_mem.id, v_comm.id,
          jsonb_build_object('status', v_status, 'invite_id', v_inv.id));

  return jsonb_build_object('membership_id', v_mem.id, 'community_id', v_comm.id, 'status', v_status);
end $$;

-- Aprobar o rechazar una solicitud pendiente (líder/admin de esa comunidad).
create function public.decide_membership(p_membership uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_mem public.memberships;
begin
  select * into v_mem from public.memberships where id = p_membership for update;
  if v_mem.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not (public.has_community_role(v_mem.community_id, array['leader', 'admin']::public.membership_role[])
          or public.is_platform_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_mem.user_id = auth.uid() then raise exception 'cannot_decide_own' using errcode = '42501'; end if;
  if v_mem.status <> 'pending' then raise exception 'invalid_state' using errcode = 'P0001'; end if;

  update public.memberships
     set status = case when p_approve then 'active' else 'rejected' end::public.membership_status,
         decided_at = now(), decided_by = auth.uid()
   where id = p_membership;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id, metadata)
  values (auth.uid(), case when p_approve then 'membership.approved' else 'membership.rejected' end,
          'membership', p_membership, v_mem.community_id, '{}'::jsonb);
end $$;

-- Revocar el acceso de un miembro. Un líder no puede revocar a un admin ni a otro líder.
create function public.revoke_membership(p_membership uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_mem public.memberships;
begin
  select * into v_mem from public.memberships where id = p_membership for update;
  if v_mem.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;

  if not public.is_platform_admin() then
    if public.has_community_role(v_mem.community_id, array['admin']::public.membership_role[]) then
      null; -- admin puede revocar a cualquiera menos a sí mismo (abajo)
    elsif public.has_community_role(v_mem.community_id, array['leader']::public.membership_role[])
          and v_mem.role = 'member' then
      null; -- líder solo puede revocar miembros
    else
      raise exception 'forbidden' using errcode = '42501';
    end if;
    if v_mem.user_id = auth.uid() then raise exception 'use_leave_community' using errcode = '42501'; end if;
  end if;

  if v_mem.status in ('revoked', 'rejected') then return; end if;

  update public.memberships
     set status = 'revoked', ended_at = now(), decided_by = auth.uid(), decided_at = now()
   where id = p_membership;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id, metadata)
  values (auth.uid(), 'membership.revoked', 'membership', p_membership, v_mem.community_id,
          jsonb_build_object('reason', left(coalesce(p_reason, ''), 200)));
end $$;

-- Salir de una comunidad por decisión propia.
create function public.leave_community(p_community uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  update public.memberships
     set status = 'expired', ended_at = now()
   where community_id = p_community and user_id = auth.uid() and status in ('active', 'pending')
  returning id into v_id;
  if v_id is not null then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id)
    values (auth.uid(), 'membership.left', 'membership', v_id, p_community);
  end if;
end $$;

-- Cambiar rol: solo administradores de plataforma.
create function public.set_membership_role(p_membership uuid, p_role public.membership_role) returns void
language plpgsql security definer set search_path = '' as $$
declare v_comm uuid;
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.memberships set role = p_role where id = p_membership
  returning community_id into v_comm;
  if v_comm is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id, metadata)
  values (auth.uid(), 'membership.role_changed', 'membership', p_membership, v_comm,
          jsonb_build_object('role', p_role));
end $$;

-- Permisos de ejecución: solo usuarios autenticados.
revoke all on function
  public.create_invite(uuid, integer, integer, text), public.revoke_invite(uuid),
  public.redeem_invite(text), public.decide_membership(uuid, boolean),
  public.revoke_membership(uuid, text), public.leave_community(uuid),
  public.set_membership_role(uuid, public.membership_role),
  public.is_platform_admin(), public.is_active_member(uuid),
  public.has_community_role(uuid, public.membership_role[]), public.shares_community_with(uuid)
  from public, anon;
grant execute on function
  public.create_invite(uuid, integer, integer, text), public.revoke_invite(uuid),
  public.redeem_invite(text), public.decide_membership(uuid, boolean),
  public.revoke_membership(uuid, text), public.leave_community(uuid),
  public.set_membership_role(uuid, public.membership_role),
  public.is_platform_admin(), public.is_active_member(uuid),
  public.has_community_role(uuid, public.membership_role[]), public.shares_community_with(uuid)
  to authenticated;
