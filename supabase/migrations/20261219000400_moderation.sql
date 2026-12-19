-- Nuva · Migración 0004 · Moderación desde el MVP (regla 6, requisito de Apple):
-- reportar contenido, bloquear (ya en 0003), resolver reportes y auditoría de acciones.
-- Nuva opera y modera; los líderes vecinales voluntarios pueden ayudar, sin trabajo extra para el administrador.

create type public.report_reason as enum ('spam', 'inappropriate', 'prohibited_item', 'scam', 'harassment', 'false_info', 'other');
create type public.report_status as enum ('open', 'reviewing', 'actioned', 'dismissed');
create type public.report_target as enum ('listing', 'user', 'message');
create type public.moderation_action as enum ('dismiss', 'warn', 'remove_listing', 'revoke_member');

create table public.reports (
  id              uuid primary key default gen_random_uuid(),
  community_id    uuid not null references public.communities (id) on delete cascade,
  reporter_id     uuid references auth.users (id) on delete set null,
  target_type     public.report_target not null,
  listing_id      uuid references public.listings (id) on delete set null,
  target_user_id  uuid references auth.users (id) on delete set null,
  message_id      bigint references public.messages (id) on delete set null,
  reason          public.report_reason not null,
  details         text check (details is null or char_length(details) <= 1000),
  -- Copia del contenido al momento del reporte: sobrevive si el autor lo borra.
  snapshot        jsonb not null default '{}'::jsonb check (pg_column_size(snapshot) <= 8000),
  status          public.report_status not null default 'open',
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500),
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz,
  resolved_by     uuid references auth.users (id) on delete set null
);
-- Un mismo usuario no puede acumular reportes abiertos idénticos (idempotencia).
create unique index reports_one_open_listing on public.reports (reporter_id, listing_id)
  where status in ('open', 'reviewing') and target_type = 'listing';
create unique index reports_one_open_user on public.reports (reporter_id, target_user_id)
  where status in ('open', 'reviewing') and target_type = 'user';
create unique index reports_one_open_message on public.reports (reporter_id, message_id)
  where status in ('open', 'reviewing') and target_type = 'message';
create index reports_community_status_idx on public.reports (community_id, status, created_at desc);

create table public.moderation_actions (
  id             bigint generated always as identity primary key,
  community_id   uuid not null references public.communities (id) on delete cascade,
  actor_id       uuid references auth.users (id) on delete set null,
  action         public.moderation_action not null,
  report_id      uuid references public.reports (id) on delete set null,
  target_user_id uuid,
  listing_id     uuid,
  note           text check (note is null or char_length(note) <= 500),
  created_at     timestamptz not null default now()
);
create index moderation_actions_community_idx on public.moderation_actions (community_id, created_at desc);

alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;

-- El que reporta ve sus reportes; líderes/admins ven los de su comunidad.
create policy reports_select_own on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy reports_select_moderators on public.reports for select to authenticated
  using (public.has_community_role(community_id, array['leader', 'admin']::public.membership_role[]));
create policy moderation_actions_select on public.moderation_actions for select to authenticated
  using (public.has_community_role(community_id, array['leader', 'admin']::public.membership_role[]));

revoke all on public.reports, public.moderation_actions from anon, authenticated;
grant select on public.reports, public.moderation_actions to authenticated;

-- Quien ha bloqueado a alguien (o fue bloqueado) no ve sus publicaciones. Política RESTRICTIVA: se suma a las demás.
create policy listings_hide_blocked on public.listings as restrictive for select to authenticated
  using (not public.users_blocked(author_id, (select auth.uid())));

-- ───────────────────────── Reportar ─────────────────────────
create function public.report_limit_check() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.report_limit_check() from public, anon, authenticated;

create function public.report_listing(p_listing uuid, p_reason public.report_reason, p_details text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_l public.listings; v_id uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_l from public.listings where id = p_listing;
  if v_l.id is null or not public.is_active_member(v_l.community_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_l.author_id = auth.uid() then raise exception 'own_content' using errcode = 'P0001'; end if;
  perform public.report_limit_check();
  insert into public.reports (community_id, reporter_id, target_type, listing_id, target_user_id, reason, details, snapshot)
  values (v_l.community_id, auth.uid(), 'listing', p_listing, v_l.author_id, p_reason, left(nullif(btrim(p_details), ''), 1000),
          jsonb_build_object('title', v_l.title, 'description', left(coalesce(v_l.description, ''), 1500), 'type', v_l.type,
                             'attributes', v_l.attributes, 'status', v_l.status))
  returning id into v_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'report.created', 'report', v_id, v_l.community_id);
  return v_id;
exception when unique_violation then
  raise exception 'already_reported' using errcode = 'P0001';
end $$;

create function public.report_user(p_user uuid, p_community uuid, p_reason public.report_reason, p_details text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.is_active_member(p_community) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_user = auth.uid() then raise exception 'own_content' using errcode = 'P0001'; end if;
  -- El reportado debe ser miembro activo de esa comunidad (evita sondear usuarios).
  if not exists (select 1 from public.memberships where community_id = p_community and user_id = p_user and status = 'active') then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform public.report_limit_check();
  select display_name into v_name from public.profiles where id = p_user;
  insert into public.reports (community_id, reporter_id, target_type, target_user_id, reason, details, snapshot)
  values (p_community, auth.uid(), 'user', p_user, p_reason, left(nullif(btrim(p_details), ''), 1000), jsonb_build_object('display_name', coalesce(v_name, '')))
  returning id into v_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'report.created', 'report', v_id, p_community);
  return v_id;
exception when unique_violation then
  raise exception 'already_reported' using errcode = 'P0001';
end $$;

-- Reportar un mensaje: solo participantes. Se guarda el contexto (últimos 10 mensajes) como evidencia.
create function public.report_message(p_message bigint, p_reason public.report_reason, p_details text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_m public.messages; v_c public.conversations; v_id uuid; v_ctx jsonb;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_m from public.messages where id = p_message;
  if v_m.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into v_c from public.conversations where id = v_m.conversation_id;
  if auth.uid() not in (v_c.buyer_id, v_c.seller_id) or not public.is_active_member(v_c.community_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_m.kind = 'system' or v_m.sender_id = auth.uid() then raise exception 'own_content' using errcode = 'P0001'; end if;
  perform public.report_limit_check();
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'sender', x.sender_id, 'kind', x.kind, 'body', left(x.body, 500), 'at', x.created_at) order by x.id), '[]'::jsonb)
    into v_ctx
    from (select * from public.messages where conversation_id = v_m.conversation_id and id <= p_message order by id desc limit 10) x;
  insert into public.reports (community_id, reporter_id, target_type, message_id, target_user_id, reason, details, snapshot)
  values (v_c.community_id, auth.uid(), 'message', p_message, v_m.sender_id, p_reason, left(nullif(btrim(p_details), ''), 1000),
          jsonb_build_object('context', v_ctx))
  returning id into v_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'report.created', 'report', v_id, v_c.community_id);
  return v_id;
exception when unique_violation then
  raise exception 'already_reported' using errcode = 'P0001';
end $$;

-- ───────────────────────── Resolver (líderes/admins de la comunidad o plataforma) ─────────────────────────
create function public.resolve_report(p_report uuid, p_action public.moderation_action, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_r public.reports; v_mem uuid;
begin
  select * into v_r from public.reports where id = p_report for update;
  if v_r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not (public.is_platform_admin() or public.has_community_role(v_r.community_id, array['leader', 'admin']::public.membership_role[])) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_r.status in ('actioned', 'dismissed') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  -- Un moderador no resuelve reportes sobre sí mismo.
  if v_r.target_user_id = auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;

  if p_action = 'remove_listing' then
    if v_r.listing_id is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    update public.listings set status = 'rejected', available_until = null where id = v_r.listing_id;
  elsif p_action = 'revoke_member' then
    select id into v_mem from public.memberships
     where community_id = v_r.community_id and user_id = v_r.target_user_id and status = 'active';
    if v_mem is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    perform public.revoke_membership(v_mem, 'moderation');
  end if;

  update public.reports
     set status = case when p_action = 'dismiss' then 'dismissed'::public.report_status else 'actioned'::public.report_status end,
         resolved_at = now(), resolved_by = auth.uid(), resolution_note = left(nullif(btrim(p_note), ''), 500)
   where id = p_report;
  insert into public.moderation_actions (community_id, actor_id, action, report_id, target_user_id, listing_id, note)
  values (v_r.community_id, auth.uid(), p_action, p_report, v_r.target_user_id, v_r.listing_id, left(nullif(btrim(p_note), ''), 500));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id, metadata)
  values (auth.uid(), 'report.resolved', 'report', p_report, v_r.community_id, jsonb_build_object('action', p_action));
end $$;

revoke all on function
  public.report_listing(uuid, public.report_reason, text), public.report_user(uuid, uuid, public.report_reason, text),
  public.report_message(bigint, public.report_reason, text), public.resolve_report(uuid, public.moderation_action, text)
  from public, anon, authenticated;
grant execute on function
  public.report_listing(uuid, public.report_reason, text), public.report_user(uuid, uuid, public.report_reason, text),
  public.report_message(bigint, public.report_reason, text), public.resolve_report(uuid, public.moderation_action, text)
  to authenticated;
