# apps/admin — Panel de moderación y administración de Nuva

Panel web (Next.js + TypeScript + Tailwind) para que el equipo Nuva y los líderes vecinales moderen reportes,
gestionen miembros e invitaciones. **No recibe trabajo extra el administrador del edificio**: Nuva opera y modera.

## Cómo funciona la seguridad (en simple)
- El panel **no usa** la clave `service_role`. Solo usa la URL y la clave pública (anon) de Supabase, más la **sesión de quien ingresa**.
- Quien decide qué puede ver o hacer cada persona es la base de datos (reglas RLS y funciones SQL). Si el panel mostrara un botón de más, el servidor igualmente lo rechazaría.
- No se muestran correos, teléfonos ni números de depto: solo el nombre visible.

## 1. Configurar
1. Copia `apps/admin/.env.example` a `apps/admin/.env.local` y completa:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (la clave **anon/public**; jamás la `service_role`).
2. Desde la raíz del repo: `export PATH="$HOME/.local/bin:$PATH"` y `pnpm install`.

## 2. Crear un usuario administrador
1. En el dashboard de Supabase: **Authentication → Users → Add user → Create new user**. Ingresa correo y contraseña y marca *Auto Confirm User*.
2. Al crearse el usuario se crea su perfil automáticamente.

### Hacerlo administrador de plataforma (equipo Nuva)
En **SQL Editor** de Supabase ejecuta (cambia el correo):

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'admin@ejemplo.cl';
```

### Hacerlo líder o administrador de una comunidad
Debe ser miembro activo de la comunidad (por código de invitación en la app) y luego un administrador de plataforma le cambia el rol desde el panel (Comunidades → Miembros → Rol).

## 3. Ejecutar
Desde la raíz: `pnpm --filter @nuva/admin dev` y abre http://localhost:3000.
Otros comandos (en `apps/admin`): `pnpm build`, `pnpm start`, `pnpm typecheck`, `pnpm test`.

## 4. Qué puede hacer cada rol
| Función | Líder vecinal | Administrador de comunidad | Administrador de plataforma |
|---|---|---|---|
| Ver reportes de su comunidad y resolverlos (descartar, advertir, retirar publicación, revocar miembro) | Sí | Sí | Solo si además es líder/admin de esa comunidad (ver limitaciones) |
| Aprobar / rechazar solicitudes de ingreso | Sí | Sí | Sí |
| Revocar acceso de un miembro | Solo miembros | Cualquiera (menos a sí mismo) | Cualquiera |
| Cambiar roles | No | No | Sí |
| Crear / revocar invitaciones | Sí | Sí | Sí |
| Ver todas las comunidades | No (solo las suyas) | No (solo las suyas) | Sí |

Las invitaciones se guardan cifradas (hash): el código en claro se muestra **una sola vez** al crearlo. Si se pierde, crea otro.

## 5. Limitaciones conocidas (por las reglas RLS actuales)
No se modificaron migraciones; estas limitaciones deben resolverse con una migración nueva:
1. **Reportes y administradores de plataforma**: las políticas de `reports` y `moderation_actions` solo permiten leer a líderes/admins con membresía activa en la comunidad; no incluyen `is_platform_admin()`. Un administrador de plataforma sin membresía no verá reportes (aunque `resolve_report` sí lo autorizaría).
2. **Auditoría**: `audit_logs` no tiene política de lectura, por lo que la sección «Historial» muestra `moderation_actions` y no el registro general.
3. **Nombres de solicitudes pendientes**: un líder solo puede leer perfiles de miembros *activos*; las solicitudes pendientes pueden aparecer como «Nombre no disponible». El administrador de plataforma sí los ve.
4. Las comunidades suspendidas o archivadas dejan sin efecto el rol de líder/admin (`has_community_role` exige comunidad activa).
5. No hay MFA para cuentas privilegiadas todavía (previsto en `docs/product/FUNCIONES.md` §12); se puede activar en Supabase Auth.
