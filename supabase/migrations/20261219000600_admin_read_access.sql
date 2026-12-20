-- 0006 · Lectura para el panel admin: el admin de plataforma ve reportes y acciones de moderación de TODAS las
-- comunidades (antes solo líderes/admins de su comunidad), y el registro de auditoría queda legible para
-- admins de plataforma y admins de su comunidad. Solo lectura: las escrituras siguen siendo por funciones.

create policy reports_select_platform_admin on public.reports for select to authenticated
  using (public.is_platform_admin());
create policy moderation_actions_select_platform_admin on public.moderation_actions for select to authenticated
  using (public.is_platform_admin());

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (
    public.is_platform_admin()
    or (community_id is not null and public.has_community_role(community_id, array['admin']::public.membership_role[]))
  );
grant select on public.audit_logs to authenticated;
