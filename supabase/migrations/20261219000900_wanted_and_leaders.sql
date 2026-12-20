-- "Estoy buscando": solicitudes de vecinos y respuestas de vendedores. + lista de miembros para líderes.
create type public.wanted_status as enum ('open', 'resolved', 'cancelled');

create table public.wanted_posts (
  id           uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  author_id    uuid not null references auth.users (id) on delete cascade,
  category_id  uuid references public.categories (id),
  title        text not null check (char_length(btrim(title)) between 3 and 80),
  description  text check (description is null or char_length(description) <= 1000),
  status       public.wanted_status not null default 'open',
  expires_at   timestamptz not null default now() + interval '14 days',
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  unique (id, community_id)
);
create index wanted_posts_feed_idx on public.wanted_posts (community_id, status, created_at desc);
create index wanted_posts_author_idx on public.wanted_posts (author_id, status);

create table public.wanted_responses (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null,
  community_id uuid not null,
  responder_id uuid not null references auth.users (id) on delete cascade,
  message      text not null check (char_length(btrim(message)) between 1 and 500),
  listing_id   uuid,  -- publicación propia que ofrece (opcional, se valida en la función)
  created_at   timestamptz not null default now(),
  unique (post_id, responder_id),
  foreign key (post_id, community_id) references public.wanted_posts (id, community_id) on delete cascade
);
create index wanted_responses_post_idx on public.wanted_responses (post_id, created_at);

alter table public.wanted_posts enable row level security;
alter table public.wanted_responses enable row level security;

-- Las solicitudes las ven los miembros activos de la comunidad (salvo autores bloqueados en cualquier dirección).
create policy wanted_posts_select on public.wanted_posts for select to authenticated
  using (public.is_active_member(community_id) and (author_id = (select auth.uid()) or not public.users_blocked((select auth.uid()), author_id)));
-- Las respuestas solo las ven quien responde y el autor de la solicitud.
create policy wanted_responses_select on public.wanted_responses for select to authenticated
  using (public.is_active_member(community_id) and (
    responder_id = (select auth.uid())
    or exists (select 1 from public.wanted_posts p where p.id = post_id and p.author_id = (select auth.uid()))));
revoke all on public.wanted_posts, public.wanted_responses from anon, authenticated;
grant select on public.wanted_posts, public.wanted_responses to authenticated;

create function public.create_wanted(p_community uuid, p_title text, p_description text default null, p_category uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.is_active_member(p_community) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 80 then raise exception 'invalid_title' using errcode = 'P0001'; end if;
  -- Anti-spam: máx. 3 abiertas y 5 por día.
  if (select count(*) from public.wanted_posts where author_id = auth.uid() and community_id = p_community and status = 'open' and expires_at > now()) >= 3
     or (select count(*) from public.wanted_posts where author_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  insert into public.wanted_posts (community_id, author_id, category_id, title, description)
  values (p_community, auth.uid(), p_category, btrim(p_title), left(nullif(btrim(p_description), ''), 1000))
  returning id into v_id;
  return v_id;
end $$;

create function public.respond_wanted(p_post uuid, p_message text, p_listing uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_p public.wanted_posts; v_id uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_p from public.wanted_posts where id = p_post;
  if v_p.id is null or not public.is_active_member(v_p.community_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_p.author_id = auth.uid() then raise exception 'own_content' using errcode = 'P0001'; end if;
  if v_p.status <> 'open' or v_p.expires_at <= now() then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if public.users_blocked(auth.uid(), v_p.author_id) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 1 and 500 then raise exception 'invalid_message' using errcode = 'P0001'; end if;
  if p_listing is not null and not exists (
    select 1 from public.listings l where l.id = p_listing and l.author_id = auth.uid() and l.community_id = v_p.community_id and l.status = 'active'
  ) then raise exception 'invalid_listing' using errcode = 'P0001'; end if;
  if (select count(*) from public.wanted_responses where responder_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.wanted_responses (post_id, community_id, responder_id, message, listing_id)
  values (p_post, v_p.community_id, auth.uid(), btrim(p_message), p_listing) returning id into v_id;
  select display_name into v_name from public.profiles where id = auth.uid();
  perform public.notify(v_p.author_id, 'wanted_response', v_p.community_id,
    jsonb_build_object('post_id', p_post, 'post_title', left(v_p.title, 80), 'responder_name', left(coalesce(v_name, ''), 60)));
  return v_id;
exception when unique_violation then
  raise exception 'already_responded' using errcode = 'P0001';
end $$;

create function public.set_wanted_status(p_post uuid, p_status public.wanted_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_status = 'open' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.wanted_posts set status = p_status, resolved_at = now()
   where id = p_post and author_id = auth.uid() and status = 'open';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

-- Miembros de una comunidad para líderes/admins (con nombre, sin correo ni teléfono).
create function public.list_community_members(p_community uuid)
returns table (membership_id uuid, user_id uuid, display_name text, role public.membership_role, status public.membership_status, requested_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.has_community_role(p_community, array['leader', 'admin']::public.membership_role[]) or public.is_platform_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select m.id, m.user_id, coalesce(nullif(p.display_name, ''), ''), m.role, m.status, m.requested_at
      from public.memberships m left join public.profiles p on p.id = m.user_id
     where m.community_id = p_community and m.status in ('pending', 'active')
     order by (m.status = 'pending') desc, m.requested_at desc;
end $$;

revoke all on function public.create_wanted(uuid, text, text, uuid), public.respond_wanted(uuid, text, uuid),
  public.set_wanted_status(uuid, public.wanted_status), public.list_community_members(uuid) from public, anon, authenticated;
grant execute on function public.create_wanted(uuid, text, text, uuid), public.respond_wanted(uuid, text, uuid),
  public.set_wanted_status(uuid, public.wanted_status), public.list_community_members(uuid) to authenticated;
