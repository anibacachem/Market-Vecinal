# Seguridad — matriz de permisos y modelo de amenazas

Principio rector: **el cliente es hostil**. Toda regla de acceso se impone en la base de datos (RLS + funciones). La UI solo oculta botones.

## 1. Matriz de permisos (implementada en 0001)

Leyenda: ✅ permitido · ❌ denegado · 🔒 solo vía función del servidor · — no aplica.

| Acción | Anónimo | Usuario sin comunidad | `pending` | `member` activo | `leader` | `admin` comunidad | Plataforma |
|---|---|---|---|---|---|---|---|
| Leer tablas | ❌ | solo lo propio | su comunidad (nombre) y su membresía | su comunidad | + membresías e invitaciones | + ídem | ✅ |
| Ver perfil de otros | ❌ | ❌ | ❌ | solo quienes comparten comunidad activa | ídem | ídem | ✅ |
| Editar su perfil (nombre, avatar, idioma) | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Canjear código de invitación | ❌ | 🔒 | — | — | — | — | 🔒 |
| Crear/revocar invitaciones | ❌ | ❌ | ❌ | ❌ | 🔒 | 🔒 | 🔒 |
| Aprobar/rechazar solicitudes | ❌ | ❌ | ❌ | ❌ | 🔒 (no la propia) | 🔒 (no la propia) | 🔒 |
| Revocar acceso de un miembro | ❌ | ❌ | ❌ | ❌ | 🔒 solo `member` | 🔒 a cualquiera salvo sí mismo | 🔒 |
| Salir de una comunidad | ❌ | — | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 |
| Cambiar rol de un miembro | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🔒 |
| Editar descripción/portada/`requires_approval` | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | solo `service_role` |
| Cambiar `plan`, `status`, país, moneda de la comunidad | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | solo `service_role` |
| Insertar/editar/borrar `memberships` directamente | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | solo `service_role` |
| Leer `audit_logs`, `invite_attempts`, `platform_admins` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | solo `service_role` |

Las restricciones críticas (aislamiento, escalada de privilegios, invitaciones, revocación, lectura de tablas internas) están cubiertas por pruebas en `supabase/tests/rls/core.rls.test.ts`; no todas las celdas tienen prueba individual todavía.

### Catálogo (implementado en 0002)

| Acción | Anónimo | Fuera de la comunidad / revocado | `member` activo (ajeno) | Autor | `leader` / `admin` |
|---|---|---|---|---|---|
| Ver publicaciones activas y vigentes | ❌ | ❌ | ✅ | ✅ | ✅ |
| Ver borradores / pausadas / vencidas | ❌ | ❌ | ❌ | ✅ | ✅ (no borradores) |
| Crear borrador | ❌ | ❌ | ✅ (solo a su nombre y en su comunidad) | ✅ | ✅ |
| Editar contenido | ❌ | ❌ | ❌ | ✅ (con membresía activa) | ❌ |
| Cambiar estado / fechas / comunidad / autor | ❌ | ❌ | ❌ | 🔒 solo estado vía función | 🔒 |
| Fotos: leer / subir / borrar | ❌ | ❌ | leer | ✅ | leer |
| Buscar en una comunidad | ❌ | ❌ (`forbidden`) | ✅ | ✅ | ✅ |
| Favoritos | ❌ | ❌ | solo propios | solo propios | solo propios |
| `expire_listings` | ❌ | ❌ | ❌ | ❌ | solo `service_role` |

Cubierto por 30 pruebas en `supabase/tests/rls/catalog.rls.test.ts`.

Las reglas de fases siguientes (chat, pedidos, reportes) se añaden a esta matriz al implementarse, con sus pruebas.

## 2. Modelo de amenazas inicial (STRIDE resumido)

| # | Amenaza | Vector | Mitigación | Estado |
|---|---|---|---|---|
| T1 | **Acceso a datos de otra comunidad** | Peticiones directas a la API con otro `community_id` | RLS por membresía activa; el selector de la UI no concede acceso; pruebas de aislamiento | Implementado + probado |
| T2 | **Escalada de privilegios** | Auto-asignarse `admin`, editar `status`/`role` | Sin permisos de escritura en `memberships`; `set_membership_role` solo plataforma; columnas de `communities` y `profiles` con `grant` por columna | Implementado + probado |
| T3 | **Fuerza bruta de códigos de invitación** | Probar códigos | Código de 48 bits, caducidad, máx. usos, límite 5 fallos/15 min por usuario, respuesta genérica, hash en BD | Implementado + probado (límite por usuario; falta límite por IP en el borde — Fase 5) |
| T4 | **Fuga de códigos** | Lectura de la tabla de invitaciones | Solo hash SHA-256; lectura solo líder/admin; el código se muestra una vez | Implementado + probado |
| T5 | **Residente que se muda / expulsado reingresa** | Reusar código | `revoked/rejected/suspended` no reingresan con código | Implementado + probado |
| T6 | **Suplantación / cuentas falsas** | Registro masivo con emails | OTP por email + código de comunidad + aprobación opcional + límites de Auth; reportes y bloqueo (F4) | Parcial |
| T7 | **Exposición de datos personales** (n.º depto, teléfono, email) | Perfiles o publicaciones | `profiles` sin email/teléfono; contacto solo dentro del chat; `community_units` privadas (F2) | Parcial (por diseño) |
| T8 | **Secretos en el cliente** | Reversa de la app | Solo URL + anon key; `service_role` solo en servidor/CI; revisión en CI (F5) | Implementado (convención) |
| T9 | **Contenido ilegal / fraude / acoso** | Publicaciones y chat | Reportes, bloqueo, moderación, auditoría, canal de soporte (F4); lista de productos prohibidos | Planificado |
| T10 | **Abuso de funciones `SECURITY DEFINER`** | Inyección vía `search_path` | `set search_path = ''` y nombres cualificados en todas; `revoke` a `public/anon`, `grant` a `authenticated` | Implementado |
| T11 | **Enumeración de comunidades** | Adivinar ids | UUID v4; RLS impide listarlas sin membresía; error genérico en canje | Implementado + probado |
| T12 | **Repudio / falta de trazabilidad** | Negar acciones administrativas | `audit_logs` de invitaciones y membresías | Implementado + probado |
| T13 | **Fotos con metadatos (EXIF/ubicación)** | Subida de imágenes | Eliminar EXIF en el cliente y/o función; buckets privados + URLs firmadas cortas | Planificado (F1) |
| T14 | **Acceso admin a chats privados** | Abuso interno | Sin acceso por defecto; procedimiento justificado y auditado | Planificado (F3/F4) |
| T15 | **Revocación vs URLs firmadas vigentes** | Enlace ya emitido | Caducidad corta (≤ 15 min) y aceptación documentada del residual | Planificado (F1) |

## 3. Reglas de desarrollo seguro
1. Toda tabla nueva: `enable row level security`, `revoke all` a `anon/authenticated`, `grant` mínimo y políticas + **prueba de aislamiento** en el mismo cambio.
2. Funciones `SECURITY DEFINER`: `set search_path = ''`, validar `auth.uid()`, nombres cualificados, `revoke ... from public, anon`.
3. Cambios de estado críticos solo por funciones (no por `update` directo).
4. Ningún dato personal ni contenido de mensajes a analítica/Sentry (configurar scrubbing).
5. Migraciones: dev → staging → producción, con aprobación explícita para producción.
6. Dependencias: versiones estables compatibles; `pnpm install --frozen-lockfile` en CI.

## 4. Cumplimiento (a validar con asesoría legal)
Ley 19.628 y Ley 21.719 (vigencia prevista 15-oct-2027) · eliminación de cuenta y datos · política de privacidad · términos de intermediación · avisos para comida preparada · requisitos de moderación de Apple/Google para contenido generado por usuarios (reportar, bloquear, filtrar, soporte).
