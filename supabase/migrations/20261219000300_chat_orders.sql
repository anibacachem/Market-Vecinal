-- Nuva · Migración 0003 · Chat interno, pedidos/reservas y calificaciones (D6/D7).
-- Sin pagos: el pedido solo coordina entrega y confirmación; el dinero se acuerda en persona.
-- Regla 9: un contacto NO cuenta como venta; solo un pedido `completed` (confirmado por ambos lados).
-- Todo cambio de estado ocurre en funciones SECURITY DEFINER; el cliente solo lee (RLS) y llama RPC.

-- ───────────────────────── Tipos ─────────────────────────
create type public.order_status as enum ('requested', 'accepted', 'delivered', 'completed', 'rejected', 'cancelled');
create type public.payment_method as enum ('cash', 'transfer', 'external_link', 'free', 'exchange');

-- ───────────────────────── Bloqueos entre usuarios ─────────────────────────
create table public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
create policy blocks_select_own on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));

-- ¿Hay un bloqueo en cualquier dirección entre a y b? Solo responde si quien pregunta es una de las partes
-- (así no sirve para sondear bloqueos ajenos).
create function public.users_blocked(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() in (p_a, p_b) and exists (
    select 1 from public.user_blocks
    where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a));
$$;

create function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  -- Solo se puede bloquear a quien comparte comunidad (evita sondear si un UUID existe).
  if not public.shares_community_with(p_user) then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id) values (auth.uid(), 'user.blocked', 'user', p_user);
end $$;

create function public.unblock_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = p_user;
end $$;

-- ───────────────────────── Conversaciones y mensajes ─────────────────────────
create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  community_id    uuid not null references public.communities (id) on delete cascade,
  listing_id      uuid not null,
  buyer_id        uuid not null references auth.users (id) on delete cascade,
  seller_id       uuid not null references auth.users (id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  check (buyer_id <> seller_id),
  unique (listing_id, buyer_id),
  unique (id, community_id),
  foreign key (listing_id, community_id) references public.listings (id, community_id) on delete cascade
);
create index conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller_idx on public.conversations (seller_id, last_message_at desc);

create table public.messages (
  id              bigint generated always as identity primary key,
  conversation_id uuid not null,
  community_id    uuid not null,
  sender_id       uuid references auth.users (id) on delete set null,
  kind            text not null default 'text' check (kind in ('text', 'system')),
  body            text not null check (char_length(btrim(body)) between 1 and 2000),
  meta            jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 1000),
  created_at      timestamptz not null default now(),
  foreign key (conversation_id, community_id) references public.conversations (id, community_id) on delete cascade
);
create index messages_conversation_idx on public.messages (conversation_id, id desc);
create index messages_sender_recent_idx on public.messages (sender_id, created_at desc);

create table public.conversation_reads (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  last_read_at    timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
create trigger messages_touch after insert on public.messages for each row execute function public.touch_conversation();

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.conversation_reads enable row level security;

-- Solo participantes con membresía vigente en la comunidad de la conversación.
create policy conversations_select on public.conversations for select to authenticated
  using (public.is_active_member(community_id) and (select auth.uid()) in (buyer_id, seller_id));
create policy messages_select on public.messages for select to authenticated
  using (public.is_active_member(community_id) and exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (select auth.uid()) in (c.buyer_id, c.seller_id)));
create policy reads_select_own on public.conversation_reads for select to authenticated using (user_id = (select auth.uid()));

-- ───────────────────────── Pedidos ─────────────────────────
create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  community_id       uuid not null references public.communities (id) on delete cascade,
  listing_id         uuid not null,
  conversation_id    uuid not null,
  buyer_id           uuid not null references auth.users (id) on delete cascade,
  seller_id          uuid not null references auth.users (id) on delete cascade,
  quantity           integer not null check (quantity between 1 and 999),
  unit_price_amount  bigint check (unit_price_amount is null or unit_price_amount >= 0),
  total_amount       bigint check (total_amount is null or total_amount >= 0),
  currency           char(3) not null,
  payment_method     public.payment_method not null,
  note               text check (note is null or char_length(note) <= 500),
  status             public.order_status not null default 'requested',
  cancel_reason      text check (cancel_reason is null or char_length(cancel_reason) <= 300),
  created_at         timestamptz not null default now(),
  accepted_at        timestamptz,
  delivered_at       timestamptz,
  completed_at       timestamptz,
  closed_at          timestamptz,
  check (buyer_id <> seller_id),
  unique (id, community_id),
  foreign key (listing_id, community_id) references public.listings (id, community_id) on delete cascade,
  foreign key (conversation_id, community_id) references public.conversations (id, community_id) on delete cascade
);
-- Un comprador no puede tener dos pedidos abiertos por la misma publicación (idempotencia al reintentar).
create unique index orders_one_open_per_buyer on public.orders (listing_id, buyer_id)
  where status in ('requested', 'accepted', 'delivered');
create index orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index orders_seller_idx on public.orders (seller_id, created_at desc);
create index orders_conversation_idx on public.orders (conversation_id);

alter table public.orders enable row level security;
create policy orders_select on public.orders for select to authenticated
  using (public.is_active_member(community_id) and (select auth.uid()) in (buyer_id, seller_id));

-- ───────────────────────── Calificaciones ─────────────────────────
create table public.ratings (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null,
  community_id uuid not null,
  rater_id     uuid not null references auth.users (id) on delete cascade,
  ratee_id     uuid not null references auth.users (id) on delete cascade,
  score        smallint not null check (score between 1 and 5),
  comment      text check (comment is null or char_length(comment) <= 500),
  created_at   timestamptz not null default now(),
  check (rater_id <> ratee_id),
  unique (order_id, rater_id),
  foreign key (order_id, community_id) references public.orders (id, community_id) on delete cascade
);
create index ratings_ratee_idx on public.ratings (ratee_id, created_at desc);
alter table public.ratings enable row level security;
-- La reputación es visible para los miembros de la comunidad donde ocurrió el pedido.
create policy ratings_select on public.ratings for select to authenticated using (public.is_active_member(community_id));

-- ───────────────────────── Permisos de tablas ─────────────────────────
revoke all on public.user_blocks, public.conversations, public.messages, public.conversation_reads, public.orders, public.ratings
  from anon, authenticated;
grant select on public.user_blocks, public.conversations, public.messages, public.conversation_reads, public.orders, public.ratings
  to authenticated;

-- ───────────────────────── Funciones ─────────────────────────
create function public.post_system_message(p_conversation uuid, p_community uuid, p_code text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.messages (conversation_id, community_id, sender_id, kind, body, meta)
  values (p_conversation, p_community, null, 'system', p_code, p_meta);
$$;
revoke all on function public.post_system_message(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- Abrir (o recuperar) la conversación de un comprador con el vendedor de una publicación.
create function public.start_conversation(p_listing uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_l public.listings; v_id uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_l from public.listings where id = p_listing;
  if v_l.id is null or not public.is_active_member(v_l.community_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_l.author_id = auth.uid() then raise exception 'own_listing' using errcode = 'P0001'; end if;
  if v_l.status not in ('active', 'reserved', 'out_of_stock') or v_l.expires_at <= now() then
    raise exception 'listing_unavailable' using errcode = 'P0001';
  end if;
  if public.users_blocked(auth.uid(), v_l.author_id) then raise exception 'blocked' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.memberships m where m.community_id = v_l.community_id and m.user_id = v_l.author_id and m.status = 'active') then
    raise exception 'listing_unavailable' using errcode = 'P0001';
  end if;

  insert into public.conversations (community_id, listing_id, buyer_id, seller_id)
  values (v_l.community_id, p_listing, auth.uid(), v_l.author_id)
  on conflict (listing_id, buyer_id) do nothing;
  select id into v_id from public.conversations where listing_id = p_listing and buyer_id = auth.uid();
  return v_id;
end $$;

create function public.send_message(p_conversation uuid, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_c public.conversations; v_other uuid; v_id bigint; v_body text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_c from public.conversations where id = p_conversation;
  if v_c.id is null or auth.uid() not in (v_c.buyer_id, v_c.seller_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_active_member(v_c.community_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_body) not between 1 and 2000 then raise exception 'invalid_message' using errcode = 'P0001'; end if;
  v_other := case when auth.uid() = v_c.buyer_id then v_c.seller_id else v_c.buyer_id end;
  if public.users_blocked(auth.uid(), v_other) then raise exception 'blocked' using errcode = 'P0001'; end if;
  -- Límite anti-spam: 20 mensajes por minuto por usuario.
  if (select count(*) from public.messages where sender_id = auth.uid() and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.messages (conversation_id, community_id, sender_id, body)
  values (p_conversation, v_c.community_id, auth.uid(), v_body) returning id into v_id;
  -- Quien escribe tiene la conversación leída.
  insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (p_conversation, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;
  return v_id;
end $$;

create function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_c public.conversations;
begin
  select * into v_c from public.conversations where id = p_conversation;
  if v_c.id is null or auth.uid() not in (v_c.buyer_id, v_c.seller_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (p_conversation, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;
end $$;

-- Bandeja: una fila por conversación, con contraparte, publicación, último mensaje y no leídos.
create function public.list_my_conversations() returns table (
  id uuid, community_id uuid, listing_id uuid, listing_title text, counterpart_id uuid, counterpart_name text,
  i_am_seller boolean, last_message_at timestamptz, last_body text, last_kind text, unread integer, open_order_status public.order_status)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.community_id, c.listing_id, l.title,
         case when c.buyer_id = auth.uid() then c.seller_id else c.buyer_id end,
         coalesce(p.display_name, ''),
         c.seller_id = auth.uid(),
         c.last_message_at,
         lm.body, lm.kind,
         (select count(*)::integer from public.messages m
           where m.conversation_id = c.id and m.sender_id is distinct from auth.uid()
             and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz)),
         (select o.status from public.orders o where o.conversation_id = c.id
            and o.status in ('requested', 'accepted', 'delivered') order by o.created_at desc limit 1)
  from public.conversations c
  join public.listings l on l.id = c.listing_id
  left join public.profiles p on p.id = case when c.buyer_id = auth.uid() then c.seller_id else c.buyer_id end
  left join public.conversation_reads r on r.conversation_id = c.id and r.user_id = auth.uid()
  left join lateral (select body, kind from public.messages where conversation_id = c.id order by id desc limit 1) lm on true
  where c.buyer_id = auth.uid() or c.seller_id = auth.uid()
  order by c.last_message_at desc;
$$;

-- Crear un pedido/reserva. Reintentos seguros: el índice único impide duplicados abiertos.
create function public.request_order(p_listing uuid, p_quantity integer, p_payment public.payment_method, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_l public.listings; v_conv uuid; v_id uuid; v_unit bigint; v_total bigint; v_pay public.payment_method := p_payment;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_quantity is null or p_quantity not between 1 and 999 then raise exception 'invalid_quantity' using errcode = 'P0001'; end if;
  select * into v_l from public.listings where id = p_listing for share;
  if v_l.id is null or not public.is_active_member(v_l.community_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_l.author_id = auth.uid() then raise exception 'own_listing' using errcode = 'P0001'; end if;
  if v_l.status <> 'active' or v_l.expires_at <= now() then raise exception 'listing_unavailable' using errcode = 'P0001'; end if;
  if v_l.stock is not null and v_l.stock < p_quantity then raise exception 'insufficient_stock' using errcode = 'P0001'; end if;
  if v_l.stock is null and p_quantity <> 1 then raise exception 'invalid_quantity' using errcode = 'P0001'; end if;
  if exists (select 1 from public.orders where listing_id = p_listing and buyer_id = auth.uid() and status in ('requested', 'accepted', 'delivered')) then
    raise exception 'order_exists' using errcode = 'P0001';
  end if;

  v_conv := public.start_conversation(p_listing);
  if v_l.pricing = 'free' then v_pay := 'free'; end if;
  if v_l.type = 'exchange' then v_pay := 'exchange'; end if;
  v_unit := case when v_l.pricing = 'free' then 0 else v_l.price_amount end;
  v_total := case when v_unit is null then null else v_unit * p_quantity end;

  insert into public.orders (community_id, listing_id, conversation_id, buyer_id, seller_id, quantity, unit_price_amount, total_amount, currency, payment_method, note)
  values (v_l.community_id, p_listing, v_conv, auth.uid(), v_l.author_id, p_quantity, v_unit, v_total, v_l.currency, v_pay, nullif(btrim(p_note), ''))
  returning id into v_id;
  perform public.post_system_message(v_conv, v_l.community_id, 'order.requested', jsonb_build_object('order_id', v_id));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'order.requested', 'order', v_id, v_l.community_id);
  return v_id;
end $$;

-- Función interna: carga y bloquea un pedido y valida que quien llama sea parte con membresía vigente.
create function public.lock_order_for(p_order uuid, p_role text) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_o from public.orders where id = p_order for update;
  if v_o.id is null or auth.uid() not in (v_o.buyer_id, v_o.seller_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_active_member(v_o.community_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_role = 'seller' and auth.uid() <> v_o.seller_id then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_role = 'buyer' and auth.uid() <> v_o.buyer_id then raise exception 'forbidden' using errcode = '42501'; end if;
  return v_o;
end $$;
revoke all on function public.lock_order_for(uuid, text) from public, anon, authenticated;

-- Devuelve al inventario lo reservado por un pedido aceptado.
create function public.release_order_stock(p_o public.orders) returns void
language plpgsql security definer set search_path = '' as $$
declare v_l public.listings;
begin
  select * into v_l from public.listings where id = p_o.listing_id for update;
  if v_l.id is null then return; end if;
  if v_l.stock is not null then
    update public.listings set stock = stock + p_o.quantity where id = p_o.listing_id;
  elsif v_l.status = 'reserved' then
    update public.listings set status = 'active' where id = p_o.listing_id;
  end if;
end $$;
revoke all on function public.release_order_stock(public.orders) from public, anon, authenticated;

create function public.accept_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders; v_l public.listings;
begin
  v_o := public.lock_order_for(p_order, 'seller');
  if v_o.status <> 'requested' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if public.users_blocked(v_o.buyer_id, v_o.seller_id) then raise exception 'blocked' using errcode = 'P0001'; end if;
  select * into v_l from public.listings where id = v_o.listing_id for update;
  if v_l.status <> 'active' or v_l.expires_at <= now() then raise exception 'listing_unavailable' using errcode = 'P0001'; end if;
  if v_l.stock is not null then
    if v_l.stock < v_o.quantity then raise exception 'insufficient_stock' using errcode = 'P0001'; end if;
    update public.listings set stock = stock - v_o.quantity where id = v_o.listing_id;
  else
    update public.listings set status = 'reserved' where id = v_o.listing_id;
  end if;
  update public.orders set status = 'accepted', accepted_at = now() where id = p_order;
  perform public.post_system_message(v_o.conversation_id, v_o.community_id, 'order.accepted', jsonb_build_object('order_id', p_order));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'order.accepted', 'order', p_order, v_o.community_id);
end $$;

create function public.decline_order(p_order uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders;
begin
  v_o := public.lock_order_for(p_order, 'seller');
  if v_o.status <> 'requested' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.orders set status = 'rejected', closed_at = now(), cancel_reason = left(nullif(btrim(p_reason), ''), 300) where id = p_order;
  perform public.post_system_message(v_o.conversation_id, v_o.community_id, 'order.rejected', jsonb_build_object('order_id', p_order));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'order.rejected', 'order', p_order, v_o.community_id);
end $$;

-- Cancelar: el comprador mientras no esté entregado; el vendedor solo un pedido ya aceptado.
create function public.cancel_order(p_order uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders;
begin
  v_o := public.lock_order_for(p_order, 'any');
  if v_o.status not in ('requested', 'accepted') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if auth.uid() = v_o.seller_id and v_o.status = 'requested' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_o.status = 'accepted' then perform public.release_order_stock(v_o); end if;
  update public.orders set status = 'cancelled', closed_at = now(), cancel_reason = left(nullif(btrim(p_reason), ''), 300) where id = p_order;
  perform public.post_system_message(v_o.conversation_id, v_o.community_id, 'order.cancelled',
    jsonb_build_object('order_id', p_order, 'by', case when auth.uid() = v_o.buyer_id then 'buyer' else 'seller' end));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'order.cancelled', 'order', p_order, v_o.community_id);
end $$;

create function public.mark_order_delivered(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders;
begin
  v_o := public.lock_order_for(p_order, 'seller');
  if v_o.status <> 'accepted' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.orders set status = 'delivered', delivered_at = now() where id = p_order;
  perform public.post_system_message(v_o.conversation_id, v_o.community_id, 'order.delivered', jsonb_build_object('order_id', p_order));
end $$;

create function public.confirm_order_received(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders; v_l public.listings;
begin
  v_o := public.lock_order_for(p_order, 'buyer');
  if v_o.status <> 'delivered' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.orders set status = 'completed', completed_at = now(), closed_at = now() where id = p_order;
  select * into v_l from public.listings where id = v_o.listing_id for update;
  if v_l.stock is null and v_l.status = 'reserved' then
    update public.listings set status = 'sold' where id = v_o.listing_id;
  end if;
  perform public.post_system_message(v_o.conversation_id, v_o.community_id, 'order.completed', jsonb_build_object('order_id', p_order));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id) values (auth.uid(), 'order.completed', 'order', p_order, v_o.community_id);
end $$;

create function public.rate_order(p_order uuid, p_score integer, p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.orders; v_ratee uuid;
begin
  v_o := public.lock_order_for(p_order, 'any');
  if v_o.status <> 'completed' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_score is null or p_score not between 1 and 5 then raise exception 'invalid_score' using errcode = 'P0001'; end if;
  v_ratee := case when auth.uid() = v_o.buyer_id then v_o.seller_id else v_o.buyer_id end;
  insert into public.ratings (order_id, community_id, rater_id, ratee_id, score, comment)
  values (p_order, v_o.community_id, auth.uid(), v_ratee, p_score, left(nullif(btrim(p_comment), ''), 500));
exception when unique_violation then
  raise exception 'already_rated' using errcode = 'P0001';
end $$;

-- Reputación agregada de un vecino (solo calificaciones de comunidades que compartes).
create function public.user_rating_summary(p_user uuid) returns table (average numeric, total integer, completed_sales integer)
language sql stable security definer set search_path = '' as $$
  select round(avg(r.score)::numeric, 2), count(*)::integer,
         (select count(*)::integer from public.orders o where o.seller_id = p_user and o.status = 'completed'
            and public.is_active_member(o.community_id))
  from public.ratings r
  where r.ratee_id = p_user and public.is_active_member(r.community_id);
$$;

-- Permisos de ejecución: solo usuarios con sesión; nunca anónimos.
revoke all on function
  public.users_blocked(uuid, uuid), public.block_user(uuid), public.unblock_user(uuid), public.start_conversation(uuid),
  public.send_message(uuid, text), public.mark_conversation_read(uuid), public.list_my_conversations(),
  public.request_order(uuid, integer, public.payment_method, text), public.accept_order(uuid), public.decline_order(uuid, text),
  public.cancel_order(uuid, text), public.mark_order_delivered(uuid), public.confirm_order_received(uuid),
  public.rate_order(uuid, integer, text), public.user_rating_summary(uuid), public.touch_conversation()
  from public, anon, authenticated;
grant execute on function
  public.users_blocked(uuid, uuid), public.block_user(uuid), public.unblock_user(uuid), public.start_conversation(uuid),
  public.send_message(uuid, text), public.mark_conversation_read(uuid), public.list_my_conversations(),
  public.request_order(uuid, integer, public.payment_method, text), public.accept_order(uuid), public.decline_order(uuid, text),
  public.cancel_order(uuid, text), public.mark_order_delivered(uuid), public.confirm_order_received(uuid),
  public.rate_order(uuid, integer, text), public.user_rating_summary(uuid)
  to authenticated;

-- Tiempo real: los mensajes se publican respetando RLS (solo los participantes los reciben).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
