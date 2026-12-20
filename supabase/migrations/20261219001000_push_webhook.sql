-- Envío de push: al crearse un aviso, la base llama a la Edge Function `push` (pg_net).
-- Solo se activa donde exista pg_net (Supabase). El secreto y la URL viven en Vault, no en el código.
do $outer$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;

    create or replace function public.trg_push_notification() returns trigger
    language plpgsql security definer set search_path = '' as $fn$
    declare v_url text; v_secret text;
    begin
      select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_url';
      select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
      if v_url is null or v_secret is null then return new; end if;  -- push aún no configurado
      perform net.http_post(
        url := v_url,
        body := jsonb_build_object('id', new.id),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
        timeout_milliseconds := 5000);
      return new;
    exception when others then
      return new;  -- un fallo del envío nunca debe impedir crear el aviso
    end $fn$;
    revoke all on function public.trg_push_notification() from public, anon, authenticated;

    drop trigger if exists notifications_push on public.notifications;
    create trigger notifications_push after insert on public.notifications
      for each row execute function public.trg_push_notification();
  end if;
end $outer$;
