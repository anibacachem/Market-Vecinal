-- 0005 · Multicategoría: una publicación puede tener hasta 2 categorías adicionales (3 en total).
-- La categoría principal (category_id) define el "tipo" de formulario; las adicionales deben ser del mismo tipo
-- (comida / producto / servicio) para que los campos obligatorios sigan siendo coherentes.

alter table public.listings
  add column extra_category_ids uuid[] not null default '{}',
  add constraint listings_extra_categories_max check (cardinality(extra_category_ids) <= 2);

create index listings_extra_categories_idx on public.listings using gin (extra_category_ids);

grant insert (extra_category_ids) on public.listings to authenticated;
grant update (extra_category_ids) on public.listings to authenticated;

create function public.listings_validate_extra_categories() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_kind public.category_kind;
  v_bad integer;
begin
  if cardinality(new.extra_category_ids) = 0 then return new; end if;
  if new.category_id = any(new.extra_category_ids)
     or (select count(distinct x) from unnest(new.extra_category_ids) x) <> cardinality(new.extra_category_ids) then
    raise exception 'invalid_categories' using errcode = 'P0001';
  end if;
  select kind into v_kind from public.categories where id = new.category_id;
  select count(*) into v_bad
    from unnest(new.extra_category_ids) x
    left join public.categories c on c.id = x
   where c.id is null or c.kind <> v_kind;
  if v_bad > 0 then raise exception 'invalid_categories' using errcode = 'P0001'; end if;
  return new;
end $$;

create trigger listings_validate_extra_categories
  before insert or update of category_id, extra_category_ids on public.listings
  for each row execute function public.listings_validate_extra_categories();

revoke all on function public.listings_validate_extra_categories() from public, anon, authenticated;

-- La búsqueda por categoría incluye las categorías adicionales.
create or replace function public.search_listings(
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
         and (p_category is null or (l.category_id = p_category or p_category = any(l.extra_category_ids)))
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
         and (p_category is null or (l.category_id = p_category or p_category = any(l.extra_category_ids)))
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
