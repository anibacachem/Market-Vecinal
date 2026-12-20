-- Avisos de moderación para el vecino: "advertir" y "publicación retirada" llegan a la app.
-- No incluyen quién reportó (privacidad del denunciante).
create type public.notice_kind as enum ('warning', 'listing_removed');

create table public.user_notices (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  community_id  uuid references public.communities (id) on delete cascade,
  kind          public.notice_kind not null,
  listing_title text check (listing_title is null or char_length(listing_title) <= 200),
  note          text check (note is null or char_length(note) <= 500),
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);
create index user_notices_user_idx on public.user_notices (user_id, created_at desc);

alter table public.user_notices enable row level security;
create policy user_notices_select_own on public.user_notices for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_notices from anon, authenticated;
grant select on public.user_notices to authenticated;

-- El vecino marca el aviso como leído (única escritura posible desde el cliente).
create function public.acknowledge_notice(p_notice uuid) returns void
language sql security definer set search_path = '' as $$
  update public.user_notices set read_at = coalesce(read_at, now()) where id = p_notice and user_id = auth.uid();
$$;
revoke all on function public.acknowledge_notice(uuid) from public, anon, authenticated;
grant execute on function public.acknowledge_notice(uuid) to authenticated;

-- resolve_report ahora entrega el aviso al vecino afectado.
create or replace function public.resolve_report(p_report uuid, p_action public.moderation_action, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_r public.reports; v_mem uuid; v_title text; v_note text := left(nullif(btrim(p_note), ''), 500);
begin
  select * into v_r from public.reports where id = p_report for update;
  if v_r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not (public.is_platform_admin() or public.has_community_role(v_r.community_id, array['leader', 'admin']::public.membership_role[])) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_r.status in ('actioned', 'dismissed') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_r.target_user_id = auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;

  if p_action = 'remove_listing' then
    if v_r.listing_id is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    update public.listings set status = 'rejected', available_until = null where id = v_r.listing_id returning title into v_title;
    if v_r.target_user_id is not null then
      insert into public.user_notices (user_id, community_id, kind, listing_title, note)
      values (v_r.target_user_id, v_r.community_id, 'listing_removed', left(v_title, 200), v_note);
    end if;
  elsif p_action = 'warn' then
    if v_r.target_user_id is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    if v_r.listing_id is not null then select title into v_title from public.listings where id = v_r.listing_id; end if;
    insert into public.user_notices (user_id, community_id, kind, listing_title, note)
    values (v_r.target_user_id, v_r.community_id, 'warning', left(v_title, 200), v_note);
  elsif p_action = 'revoke_member' then
    select id into v_mem from public.memberships
     where community_id = v_r.community_id and user_id = v_r.target_user_id and status = 'active';
    if v_mem is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
    perform public.revoke_membership(v_mem, 'moderation');
  end if;

  update public.reports
     set status = case when p_action = 'dismiss' then 'dismissed'::public.report_status else 'actioned'::public.report_status end,
         resolved_at = now(), resolved_by = auth.uid(), resolution_note = v_note
   where id = p_report;
  insert into public.moderation_actions (community_id, actor_id, action, report_id, target_user_id, listing_id, note)
  values (v_r.community_id, auth.uid(), p_action, p_report, v_r.target_user_id, v_r.listing_id, v_note);
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, community_id, metadata)
  values (auth.uid(), 'report.resolved', 'report', p_report, v_r.community_id, jsonb_build_object('action', p_action));
end $$;
