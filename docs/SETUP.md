# Puesta en marcha del entorno (dev y staging)

Guía pensada para fundadores sin experiencia avanzada: sigue los pasos en orden.

## 1. Herramientas locales
- Node 22+ y pnpm (`npm i -g pnpm`; si da error de permisos: `npm i -g pnpm --prefix ~/.local` y agrega `~/.local/bin` al PATH).
- `pnpm install` en la raíz del repo.
- Verifica: `pnpm typecheck && pnpm test` (debe terminar en verde; no necesita internet ni cuentas).

## 2. Proyecto Supabase (uno por entorno)
Crear **dos proyectos** en supabase.com: `nuva-dev` y `nuva-staging` (región cercana, p. ej. São Paulo). Producción se crea después.
1. En cada proyecto: *Authentication → Providers → Email*: activar "Email OTP"; longitud del código 6; caducidad 10 min. *Confirm email* activado.
2. *Authentication → Email Templates*: personalizar "Magic Link/OTP" para que muestre `{{ .Token }}` (el código de 6 dígitos).
3. *Authentication → Rate Limits*: dejar los límites por defecto o más estrictos (los OTP son un vector de abuso).
4. Aplicar el esquema: instalar la CLI (`pnpm dlx supabase@latest login`), luego
   ```bash
   pnpm dlx supabase@latest link --project-ref <REF_DEV>
   pnpm dlx supabase@latest db push
   ```
   Esto ejecuta `supabase/migrations/*.sql` en orden.
5. Datos de prueba (solo en el proyecto **dev**, desde el SQL editor):
   ```sql
   insert into public.communities (name, type, city, status) values ('Edificio Demo', 'building', 'Santiago', 'active');
   -- código de invitación de prueba (para entrar en la app escribe DEMO-0000-0001):
   insert into public.community_invites (community_id, code_hash, expires_at, max_uses)
   select id, public.hash_invite_code('DEMO-0000-0001'), now() + interval '30 days', 100
   from public.communities where name = 'Edificio Demo';
   ```
   Para probar el rol de líder/admin: inicia sesión una vez en la app, y luego inserta tu membresía con rol `admin`
   (`insert into public.memberships (community_id, user_id, role, status) select c.id, u.id, 'admin', 'active' from public.communities c, auth.users u where c.name = 'Edificio Demo' and u.email = 'TU_CORREO';`).
   La pantalla para crear códigos desde la app llega en la Fase 2 (panel admin).

## 3. Variables de la app
```bash
cp apps/mobile/.env.example apps/mobile/.env
# editar con la URL y la ANON key del proyecto dev (Project Settings → API)
```
**Nunca** pongas la `service_role` en la app ni en el repositorio.

## 4. Ejecutar
```bash
cd apps/mobile
pnpm exec expo start        # abre en simulador iOS/Android o Expo Go
```
Expo Go sirve para esta fase. Sign in with Apple/Google y notificaciones push requerirán un *development build* (`eas build --profile development`).

## 5. Entornos
| Entorno | Supabase | App | Uso |
|---|---|---|---|
| development | `nuva-dev` | Expo Go / dev build | Desarrollo diario, datos falsos |
| staging | `nuva-staging` | build "preview" (EAS) | Pruebas previas a publicar, datos de prueba realistas |
| production | (se crea después) | build "production" | Usuarios reales |

Cada entorno tiene credenciales y base de datos independientes. Las migraciones se aplican primero en dev, luego staging y al final producción (con aprobación explícita).
