-- Notificaciones: bandeja dentro de la app + base para push. Sin contenido de mensajes (privacidad).
create type public.notification_kind as enum ('message', 'order', 'wanted_response', 'favorite_available');

create table public.device_tokens (
  token        text primary key check (char_length(token) between 10 and 300),
  user_id      uuid not null references auth.users (id) on delete cascade,
  platform     text not null check (platform in ('ios', 'android')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index device_tokens_user_idx on public.device_tokens (user_id);

create table public.notification_preferences (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  messages   boolean not null default true,
  orders     boolean not null default true,
  wanted     boolean not null default true,
  favorites  boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  community_id uuid references public.communities (id) on delete cascade,
  kind         public.notification_kind not null,
  data         jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 1000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  pushed_at    timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.device_tokens enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;
create policy device_tokens_select_own on public.device_tokens for select to authenticated using (user_id = (select auth.uid()));
create policy notification_preferences_select_own on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_select_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.device_tokens, public.notification_preferences, public.notifications from anon, authenticated;
grant select on public.device_tokens, public.notification_preferences, public.notifications to authenticated;

-- ───────────────────────── RPC del cliente ─────────────────────────
create function public.register_device_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.device_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, last_seen_at = now();
end $$;

create function public.unregister_device_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.device_tokens where token = p_token and user_id = auth.uid();
$$;

create function public.set_notification_preferences(p_messages boolean, p_orders boolean, p_wanted boolean, p_favorites boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.notification_preferences (user_id, messages, orders, wanted, favorites)
  values (auth.uid(), coalesce(p_messages, true), coalesce(p_orders, true), coalesce(p_wanted, true), coalesce(p_favorites, true))
  on conflict (user_id) do update set messages = excluded.messages, orders = excluded.orders, wanted = excluded.wanted,
    favorites = excluded.favorites, updated_at = now();
end $$;

create function public.mark_notifications_read(p_id bigint default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_id is null or id = p_id);
$$;

revoke all on function public.register_device_token(text, text), public.unregister_device_token(text),
  public.set_notification_preferences(boolean, boolean, boolean, boolean), public.mark_notifications_read(bigint)
  from public, anon, authenticated;
grant execute on function public.register_device_token(text, text), public.unregister_device_token(text),
  public.set_notification_preferences(boolean, boolean, boolean, boolean), public.mark_notifications_read(bigint)
  to authenticated;

-- ───────────────────────── Núcleo interno ─────────────────────────
-- Crea el aviso respetando las preferencias del destinatario. Nunca invocable desde el cliente.
create function public.notify(p_user uuid, p_kind public.notification_kind, p_community uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.notification_preferences; v_on boolean;
begin
  if p_user is null then return; end if;
  select * into v_p from public.notification_preferences where user_id = p_user;
  v_on := case p_kind
            when 'message' then coalesce(v_p.messages, true)
            when 'order' then coalesce(v_p.orders, true)
            when 'wanted_response' then coalesce(v_p.wanted, true)
            when 'favorite_available' then coalesce(v_p.favorites, true) end;
  if not v_on then return; end if;
  -- Mensajes: un solo aviso sin leer por conversación (no saturar).
  if p_kind = 'message' and exists (
    select 1 from public.notifications n where n.user_id = p_user and n.kind = 'message' and n.read_at is null
       and n.data ->> 'conversation_id' = p_data ->> 'conversation_id'
  ) then return; end if;
  insert into public.notifications (user_id, community_id, kind, data) values (p_user, p_community, p_kind, p_data);
end $$;
revoke all on function public.notify(uuid, public.notification_kind, uuid, jsonb) from public, anon, authenticated;

-- ───────────────────────── Disparadores ─────────────────────────
create function public.trg_notify_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_c public.conversations; v_name text;
begin
  if new.kind <> 'text' or new.sender_id is null then return new; end if;
  select * into v_c from public.conversations where id = new.conversation_id;
  select display_name into v_name from public.profiles where id = new.sender_id;
  perform public.notify(case when new.sender_id = v_c.buyer_id then v_c.seller_id else v_c.buyer_id end,
    'message', new.community_id, jsonb_build_object('conversation_id', new.conversation_id, 'sender_name', left(coalesce(v_name, ''), 60)));
  return new;
end $$;
create trigger messages_notify after insert on public.messages for each row execute function public.trg_notify_message();

create function public.trg_notify_order() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_title text; v_to uuid;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  select title into v_title from public.listings where id = new.listing_id;
  if tg_op = 'INSERT' then
    v_to := new.seller_id;
  elsif auth.uid() is null then
    return new;
  else
    v_to := case when auth.uid() = new.buyer_id then new.seller_id else new.buyer_id end;
  end if;
  perform public.notify(v_to, 'order', new.community_id,
    jsonb_build_object('order_id', new.id, 'conversation_id', new.conversation_id, 'status', new.status, 'listing_title', left(coalesce(v_title, ''), 80)));
  return new;
end $$;
create trigger orders_notify after insert or update of status on public.orders for each row execute function public.trg_notify_order();

create function public.trg_notify_favorite_available() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select f.user_id from public.favorites f
            where f.listing_id = new.id and f.user_id <> new.author_id
              and public.is_active_member_of(f.user_id, new.community_id)
              and not public.users_blocked(f.user_id, new.author_id)
  loop
    perform public.notify(r.user_id, 'favorite_available', new.community_id,
      jsonb_build_object('listing_id', new.id, 'listing_title', left(new.title, 80)));
  end loop;
  return new;
end $$;

-- ¿Es el usuario (no el de la sesión) miembro activo? Solo para uso interno de disparadores.
create function public.is_active_member_of(p_user uuid, p_community uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.user_id = p_user and m.community_id = p_community and m.status = 'active');
$$;
revoke all on function public.is_active_member_of(uuid, uuid) from public, anon, authenticated;

create trigger listings_notify_available after update of status on public.listings
  for each row when (old.status in ('paused', 'out_of_stock', 'sold', 'reserved', 'expired') and new.status = 'active')
  execute function public.trg_notify_favorite_available();
