-- Nuva · Migración 0002 · Catálogo: categorías, publicaciones, fotos, favoritos, búsqueda, Storage.
-- Todo el contenido pertenece a una comunidad y solo lo ve quien tenga membresía ACTIVA (RLS).
-- El estado de una publicación solo cambia mediante funciones (ciclo de vida validado en servidor).

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ───────────────────────── Tipos ─────────────────────────
create type public.category_kind as enum ('product', 'food', 'service');
create type public.listing_type as enum ('new', 'used', 'prepared_food', 'service', 'donation', 'exchange');
create type public.listing_pricing as enum ('fixed', 'free', 'negotiable', 'quote');
create type public.listing_condition as enum ('new', 'like_new', 'good', 'fair');
create type public.listing_status as enum
  ('draft', 'pending_review', 'active', 'paused', 'reserved', 'sold', 'out_of_stock', 'expired', 'rejected', 'archived');

-- ───────────────────────── Utilidades ─────────────────────────
create function public.try_uuid(p text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;

-- Texto normalizado para búsqueda: minúsculas y sin acentos.
create function public.norm_text(p text) returns text
language sql stable set search_path = '' as $$
  select extensions.unaccent(lower(btrim(coalesce(p, ''))));
$$;

-- ───────────────────────── Categorías (globales, solo lectura) ─────────────────────────
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  kind        public.category_kind not null,
  sort_order  integer not null default 0,
  active      boolean not null default true
);
create table public.category_translations (
  category_id uuid not null references public.categories (id) on delete cascade,
  locale      text not null,
  name        text not null,
  primary key (category_id, locale)
);

insert into public.categories (slug, kind, sort_order) values
  ('comida-preparada', 'food', 10), ('panaderia', 'food', 20), ('alimentos-y-bebidas', 'food', 30),
  ('ropa', 'product', 40), ('hogar', 'product', 50), ('tecnologia', 'product', 60),
  ('mascotas', 'product', 70), ('plantas', 'product', 80), ('regalos', 'product', 90),
  ('intercambios', 'product', 100), ('reparaciones', 'service', 110), ('clases', 'service', 120),
  ('otros', 'product', 130);

insert into public.category_translations (category_id, locale, name)
select c.id, t.locale, t.name
from public.categories c
join (values
  ('comida-preparada', 'es-CL', 'Comida preparada'), ('comida-preparada', 'en', 'Prepared food'),
  ('panaderia', 'es-CL', 'Panadería'), ('panaderia', 'en', 'Bakery'),
  ('alimentos-y-bebidas', 'es-CL', 'Alimentos y bebidas'), ('alimentos-y-bebidas', 'en', 'Food and drinks'),
  ('ropa', 'es-CL', 'Ropa'), ('ropa', 'en', 'Clothing'),
  ('hogar', 'es-CL', 'Hogar'), ('hogar', 'en', 'Home'),
  ('tecnologia', 'es-CL', 'Tecnología'), ('tecnologia', 'en', 'Technology'),
  ('mascotas', 'es-CL', 'Mascotas'), ('mascotas', 'en', 'Pets'),
  ('plantas', 'es-CL', 'Plantas'), ('plantas', 'en', 'Plants'),
  ('regalos', 'es-CL', 'Regalos'), ('regalos', 'en', 'Gifts'),
  ('intercambios', 'es-CL', 'Intercambios'), ('intercambios', 'en', 'Swaps'),
  ('reparaciones', 'es-CL', 'Reparaciones'), ('reparaciones', 'en', 'Repairs'),
  ('clases', 'es-CL', 'Clases'), ('clases', 'en', 'Classes'),
  ('otros', 'es-CL', 'Otros'), ('otros', 'en', 'Other')
) as t (slug, locale, name) on t.slug = c.slug;

-- ───────────────────────── Publicaciones ─────────────────────────
create table public.listings (
  id             uuid primary key default gen_random_uuid(),
  community_id   uuid not null references public.communities (id) on delete cascade,
  author_id      uuid not null references auth.users (id) on delete cascade,
  category_id    uuid not null references public.categories (id),
  type           public.listing_type not null,
  title          text not null check (char_length(title) between 3 and 80),
  description    text check (char_length(description) <= 2000),
  pricing        public.listing_pricing not null default 'fixed',
  price_amount   bigint check (price_amount is null or price_amount >= 0),  -- unidades menores (CLP: pesos)
  currency       char(3) not null default 'CLP',                            -- ISO 4217, se fija desde la comunidad
  condition      public.listing_condition,
  stock          integer check (stock is null or stock >= 0),
  tags           text[] not null default '{}' check (cardinality(tags) <= 10),
  attributes     jsonb not null default '{}'::jsonb
                 check (jsonb_typeof(attributes) = 'object' and pg_column_size(attributes) <= 4000),
  status         public.listing_status not null default 'draft',
  available_until timestamptz,                          -- "Disponible hoy" mientras sea futuro
  published_at   timestamptz,
  expires_at     timestamptz,
  search_text    text not null default '',
  search_tsv     tsvector,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, community_id),
  check (
    (pricing = 'fixed' and price_amount is not null and price_amount > 0)
    or (pricing = 'free' and price_amount is null)
    or (pricing in ('negotiable', 'quote'))
  ),
  check (type <> 'donation' or pricing = 'free')
);
create index listings_feed_idx on public.listings (community_id, status, published_at desc);
create index listings_author_idx on public.listings (author_id, status);
create index listings_category_idx on public.listings (community_id, category_id, status);
create index listings_tsv_idx on public.listings using gin (search_tsv);
create index listings_trgm_idx on public.listings using gin (search_text extensions.gin_trgm_ops);

-- Mantiene search_text / search_tsv / currency y el estado "agotado" por stock.
create function public.listings_before_write() returns trigger
language plpgsql set search_path = '' as $$
declare v_currency text;
begin
  new.updated_at := now();
  new.search_text := public.norm_text(
    coalesce(new.title, '') || ' ' || coalesce(new.description, '') || ' ' || array_to_string(new.tags, ' '));
  new.search_tsv := to_tsvector('spanish', new.search_text);

  if tg_op = 'INSERT' then
    select currency into v_currency from public.communities where id = new.community_id;
    new.currency := coalesce(v_currency, 'CLP');
  end if;

  if new.stock = 0 and new.status = 'active' then
    new.status := 'out_of_stock';
  elsif tg_op = 'UPDATE' and old.status = 'out_of_stock' and new.status = 'out_of_stock'
        and coalesce(new.stock, 0) > 0 then
    new.status := 'active';
  end if;
  return new;
end $$;
create trigger listings_before_write before insert or update on public.listings
  for each row execute function public.listings_before_write();

-- ───────────────────────── Fotos ─────────────────────────
create table public.listing_media (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null,
  community_id  uuid not null,
  path          text not null unique,                      -- <community>/<listing>/<archivo>
  position      smallint not null default 0 check (position between 0 and 7),
  width         integer check (width is null or width > 0),
  height        integer check (height is null or height > 0),
  created_at    timestamptz not null default now(),
  foreign key (listing_id, community_id) references public.listings (id, community_id) on delete cascade,
  check (path like community_id::text || '/' || listing_id::text || '/%')
);
create index listing_media_listing_idx on public.listing_media (listing_id, position);

create function public.listing_media_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.listing_media where listing_id = new.listing_id) >= 8 then
    raise exception 'too_many_photos' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger listing_media_limit before insert on public.listing_media
  for each row execute function public.listing_media_limit();

-- ───────────────────────── Favoritos ─────────────────────────
create table public.favorites (
  user_id       uuid not null references auth.users (id) on delete cascade,
  listing_id    uuid not null,
  community_id  uuid not null,
  created_at    timestamptz not null default now(),
  primary key (user_id, listing_id),
  foreign key (listing_id, community_id) references public.listings (id, community_id) on delete cascade
);
create index favorites_user_idx on public.favorites (user_id, created_at desc);

-- ───────────────────────── RLS y privilegios ─────────────────────────
alter table public.categories enable row level security;
alter table public.category_translations enable row level security;
alter table public.listings enable row level security;
alter table public.listing_media enable row level security;
alter table public.favorites enable row level security;

revoke all on public.categories, public.category_translations, public.listings,
  public.listing_media, public.favorites from anon, authenticated;

grant select on public.categories, public.category_translations, public.listings,
  public.listing_media, public.favorites to authenticated;
-- Insertar: solo contenido; estado, fechas y buscadores los gestiona el servidor.
grant insert (community_id, author_id, category_id, type, title, description, pricing,
              price_amount, condition, stock, tags, attributes) on public.listings to authenticated;
grant update (category_id, type, title, description, pricing, price_amount, condition, stock,
              tags, attributes) on public.listings to authenticated;
grant delete on public.listings to authenticated;
grant insert (listing_id, community_id, path, position, width, height) on public.listing_media to authenticated;
grant delete on public.listing_media to authenticated;
grant insert (user_id, listing_id, community_id) on public.favorites to authenticated;
grant delete on public.favorites to authenticated;

create policy categories_read on public.categories for select to authenticated using (active);
create policy category_translations_read on public.category_translations for select to authenticated using (true);

create policy listings_select on public.listings for select to authenticated using (
  public.is_platform_admin()
  or (public.is_active_member(community_id) and (
        author_id = auth.uid()
     or (status in ('active', 'out_of_stock', 'reserved') and coalesce(expires_at > now(), false))
     or (status <> 'draft' and public.has_community_role(community_id, array['leader', 'admin']::public.membership_role[]))
  ))
);
create policy listings_insert on public.listings for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_member(community_id));
create policy listings_update on public.listings for update to authenticated
  using (author_id = auth.uid() and public.is_active_member(community_id)
         and status in ('draft', 'active', 'paused', 'out_of_stock', 'reserved'))
  with check (author_id = auth.uid() and public.is_active_member(community_id));
create policy listings_delete_draft on public.listings for delete to authenticated
  using (author_id = auth.uid() and status = 'draft' and public.is_active_member(community_id));

create policy listing_media_select on public.listing_media for select to authenticated using (
  public.is_active_member(community_id)
  and exists (select 1 from public.listings l where l.id = listing_media.listing_id)
);
create policy listing_media_insert on public.listing_media for insert to authenticated with check (
  public.is_active_member(community_id)
  and exists (select 1 from public.listings l
              where l.id = listing_media.listing_id and l.author_id = auth.uid()
                and l.status in ('draft', 'active', 'paused', 'out_of_stock', 'reserved'))
);
create policy listing_media_delete on public.listing_media for delete to authenticated using (
  public.is_active_member(community_id)
  and exists (select 1 from public.listings l
              where l.id = listing_media.listing_id and l.author_id = auth.uid()
                and l.status in ('draft', 'active', 'paused', 'out_of_stock', 'reserved'))
);

create policy favorites_select on public.favorites for select to authenticated
  using (user_id = auth.uid() and public.is_active_member(community_id));
create policy favorites_insert on public.favorites for insert to authenticated with check (
  user_id = auth.uid() and public.is_active_member(community_id)
  and exists (select 1 from public.listings l where l.id = favorites.listing_id)
);
create policy favorites_delete on public.favorites for delete to authenticated
  using (user_id = auth.uid());

-- ───────────────────────── Storage: fotos privadas ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-media', 'listing-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Ruta: <community_id>/<listing_id>/<archivo>
create policy listing_media_objects_read on storage.objects for select to authenticated using (
  bucket_id = 'listing-media'
  and public.is_active_member(public.try_uuid((storage.foldername(name))[1]))
);
create policy listing_media_objects_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'listing-media'
  and public.is_active_member(public.try_uuid((storage.foldername(name))[1]))
  and exists (select 1 from public.listings l
              where l.id = public.try_uuid((storage.foldername(name))[2])
                and l.community_id = public.try_uuid((storage.foldername(name))[1])
                and l.author_id = auth.uid())
);
create policy listing_media_objects_delete on storage.objects for delete to authenticated using (
  bucket_id = 'listing-media'
  and exists (select 1 from public.listings l
              where l.id = public.try_uuid((storage.foldername(name))[2])
                and l.community_id = public.try_uuid((storage.foldername(name))[1])
                and l.author_id = auth.uid())
);

-- ───────────────────────── Ciclo de vida (funciones) ─────────────────────────
create function public.listing_transition_allowed(p_from public.listing_status, p_to public.listing_status)
returns boolean language sql immutable set search_path = '' as $$
  select case p_from
    when 'draft'        then p_to in ('active', 'archived')
    when 'active'       then p_to in ('paused', 'reserved', 'sold', 'out_of_stock', 'archived', 'expired')
    when 'paused'       then p_to in ('active', 'archived')
    when 'reserved'     then p_to in ('active', 'sold', 'archived')
    when 'sold'         then p_to in ('active', 'archived')
    when 'out_of_stock' then p_to in ('active', 'paused', 'archived', 'expired')
    when 'expired'      then p_to in ('active', 'archived')
    when 'rejected'     then p_to in ('draft', 'archived')
    else false
  end;
$$;

-- Publicar: valida reglas de negocio (fotos, alimentos con ingredientes y alérgenos).
create function public.publish_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_l public.listings;
  v_kind public.category_kind;
  v_photos integer;
begin
  select * into v_l from public.listings where id = p_listing for update;
  if v_l.id is null or v_l.author_id <> auth.uid() then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_active_member(v_l.community_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_l.status not in ('draft', 'rejected') then raise exception 'invalid_state' using errcode = 'P0001'; end if;

  select kind into v_kind from public.categories where id = v_l.category_id;
  select count(*) into v_photos from public.listing_media where listing_id = p_listing;
  if v_kind <> 'service' and v_photos < 1 then raise exception 'photo_required' using errcode = 'P0001'; end if;
  if v_kind = 'food' then
    if coalesce(btrim(v_l.attributes ->> 'ingredients'), '') = ''
       or coalesce((v_l.attributes ->> 'allergens_declared')::boolean, false) = false then
      raise exception 'food_declaration_required' using errcode = 'P0001';
    end if;
  end if;

  update public.listings
     set status = 'active', published_at = now(), expires_at = now() + interval '30 days'
   where id = p_listing;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id)
  values (auth.uid(), 'listing.published', 'listing', p_listing, v_l.community_id);
end $$;

-- Cambios de estado permitidos al autor (pausar, reactivar, vendida, archivar...).
create function public.set_listing_status(p_listing uuid, p_status public.listing_status) returns void
language plpgsql security definer set search_path = '' as $$
declare v_l public.listings;
begin
  select * into v_l from public.listings where id = p_listing for update;
  if v_l.id is null or v_l.author_id <> auth.uid() then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_active_member(v_l.community_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status in ('draft', 'pending_review', 'rejected', 'expired') or v_l.status = 'draft' and p_status = 'active' then
    raise exception 'invalid_state' using errcode = 'P0001';
  end if;
  if not public.listing_transition_allowed(v_l.status, p_status) then
    raise exception 'invalid_state' using errcode = 'P0001';
  end if;
  if p_status = 'active' and v_l.stock is not null and v_l.stock = 0 then
    raise exception 'out_of_stock' using errcode = 'P0001';
  end if;

  update public.listings
     set status = p_status,
         expires_at = case when p_status = 'active' and v_l.status in ('expired', 'sold')
                           then now() + interval '30 days' else expires_at end,
         available_until = case when p_status = 'active' then available_until else null end
   where id = p_listing;
end $$;

-- Renovar una publicación vencida o por vencer.
create function public.renew_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_l public.listings;
begin
  select * into v_l from public.listings where id = p_listing for update;
  if v_l.id is null or v_l.author_id <> auth.uid() then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_active_member(v_l.community_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_l.status not in ('active', 'paused', 'out_of_stock', 'expired') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.listings
     set expires_at = now() + interval '30 days',
         status = case when v_l.status = 'expired' and coalesce(v_l.stock, 1) > 0 then 'active' else v_l.status end
   where id = p_listing;
end $$;

-- "Disponible hoy": vale hasta el fin del día en la zona horaria de la comunidad.
create function public.set_available_today(p_listing uuid, p_on boolean) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_l public.listings;
  v_tz text;
  v_until timestamptz;
begin
  select * into v_l from public.listings where id = p_listing for update;
  if v_l.id is null or v_l.author_id <> auth.uid() then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_active_member(v_l.community_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_l.status <> 'active' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  select timezone into v_tz from public.communities where id = v_l.community_id;
  v_until := case when p_on
    then (((now() at time zone v_tz)::date + 1)::timestamp at time zone v_tz) else null end;
  update public.listings set available_until = v_until where id = p_listing;
  return v_until;
end $$;

-- Tarea programada (solo service_role / pg_cron): vence publicaciones.
create function public.expire_listings() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.listings set status = 'expired', available_until = null
   where status in ('active', 'out_of_stock', 'paused', 'reserved') and expires_at <= now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ───────────────────────── Búsqueda (SECURITY INVOKER: respeta RLS) ─────────────────────────
create function public.search_listings(
  p_community uuid,
  p_query text default null,
  p_category uuid default null,
  p_type public.listing_type default null,
  p_available_today boolean default false,
  p_sort text default 'recent',
  p_limit integer default 20,
  p_after_published timestamptz default null,
  p_after_price bigint default null,
  p_after_id uuid default null
) returns setof public.listings
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_q text := public.norm_text(p_query);
  v_like text;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_max constant bigint := 9223372036854775807;
begin
  if not public.is_active_member(p_community) then raise exception 'forbidden' using errcode = '42501'; end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  if p_sort = 'price_asc' then
    return query
      select l.* from public.listings l
       where l.community_id = p_community and l.status = 'active' and l.expires_at > now()
         and (p_category is null or l.category_id = p_category)
         and (p_type is null or l.type = p_type)
         and (not p_available_today or l.available_until > now())
         and (v_q = '' or l.search_tsv @@ websearch_to_tsquery('spanish', v_q)
              or l.search_text ilike v_like
              or extensions.word_similarity(v_q, l.search_text) > 0.45)
         and (p_after_id is null
              or (coalesce(l.price_amount, v_max), l.id) > (coalesce(p_after_price, v_max), p_after_id))
       order by coalesce(l.price_amount, v_max) asc, l.id asc
       limit v_limit;
  else
    return query
      select l.* from public.listings l
       where l.community_id = p_community and l.status = 'active' and l.expires_at > now()
         and (p_category is null or l.category_id = p_category)
         and (p_type is null or l.type = p_type)
         and (not p_available_today or l.available_until > now())
         and (v_q = '' or l.search_tsv @@ websearch_to_tsquery('spanish', v_q)
              or l.search_text ilike v_like
              or extensions.word_similarity(v_q, l.search_text) > 0.45)
         and (p_after_id is null or (l.published_at, l.id) < (p_after_published, p_after_id))
       order by l.published_at desc, l.id desc
       limit v_limit;
  end if;
end $$;

-- ───────────────────────── Eliminación de cuenta ─────────────────────────
-- Borra el usuario de Auth; las FKs en cascada eliminan perfil, membresías, publicaciones,
-- fotos (filas), favoritos. Los archivos en Storage se limpian con una tarea aparte (huérfanos).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id)
  values (null, 'account.deleted', 'user', auth.uid());
  delete from auth.users where id = auth.uid();
end $$;

-- ───────────────────────── Permisos de funciones ─────────────────────────
revoke all on function
  public.publish_listing(uuid), public.set_listing_status(uuid, public.listing_status),
  public.renew_listing(uuid), public.set_available_today(uuid, boolean),
  public.expire_listings(), public.search_listings(uuid, text, uuid, public.listing_type, boolean, text, integer, timestamptz, bigint, uuid),
  public.delete_my_account(), public.try_uuid(text), public.norm_text(text),
  public.listing_transition_allowed(public.listing_status, public.listing_status)
  from public, anon;
grant execute on function
  public.publish_listing(uuid), public.set_listing_status(uuid, public.listing_status),
  public.renew_listing(uuid), public.set_available_today(uuid, boolean),
  public.search_listings(uuid, text, uuid, public.listing_type, boolean, text, integer, timestamptz, bigint, uuid),
  public.delete_my_account(), public.try_uuid(text), public.norm_text(text),
  public.listing_transition_allowed(public.listing_status, public.listing_status)
  to authenticated;
-- OJO: Supabase concede EXECUTE por defecto a anon/authenticated en funciones nuevas de public;
-- las funciones solo-servidor deben revocarse explícitamente a esos roles.
revoke all on function public.expire_listings() from public, anon, authenticated;
grant execute on function public.expire_listings() to service_role;
