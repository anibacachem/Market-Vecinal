# Base de datos — modelo y reglas

Fuente de verdad: `supabase/migrations/`. Este documento explica el diseño. **Implementado** = migración 0001; **Planificado** = fases siguientes.

## Diagrama ER

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1 perfil"
  AUTH_USERS ||--o| PLATFORM_ADMINS : "es admin plataforma"
  COMMUNITIES ||--o{ COMMUNITIES : "parent_id (torres)"
  COMMUNITIES ||--o{ MEMBERSHIPS : tiene
  AUTH_USERS ||--o{ MEMBERSHIPS : pertenece
  COMMUNITIES ||--o{ COMMUNITY_INVITES : emite
  COMMUNITY_INVITES ||--o{ MEMBERSHIPS : "invite_id"
  AUTH_USERS ||--o{ INVITE_ATTEMPTS : intenta
  COMMUNITIES ||--o{ AUDIT_LOGS : registra
  COMMUNITIES ||--o{ STORES : "(F2) tiendas"
  COMMUNITIES ||--o{ LISTINGS : "(F1) publicaciones"
  LISTINGS ||--o{ LISTING_MEDIA : fotos
  LISTINGS ||--o{ LISTING_AVAILABILITY : disponibilidad
  LISTINGS ||--o{ ORDERS : "(F3) pedidos"
  ORDERS ||--o{ CONVERSATIONS : chat
  CONVERSATIONS ||--o{ MESSAGES : mensajes
  COMMUNITIES ||--o{ WANTED_POSTS : "(F4) solicitudes"
```

## Tablas implementadas (0001)
| Tabla | Propósito | Acceso desde el cliente |
|---|---|---|
| `profiles` | Nombre visible, avatar, idioma. Se crea sola al registrarse. | Ver: el propio y los de quien comparte comunidad activa. Editar: solo el propio y solo `display_name`, `avatar_path`, `locale`. |
| `platform_admins` | Equipo Nuva. | Nada (solo service_role/migraciones). |
| `communities` | Edificio/condominio/torre/villa… Jerarquía por `parent_id`. País ISO 3166, moneda ISO 4217, zona horaria, `plan` por tramos de viviendas, `requires_approval` (D12). | Ver: si tiene membresía activa o pendiente. Editar: admin de comunidad solo `description`, `cover_path`, `requires_approval`. |
| `memberships` | Quién pertenece a qué comunidad, con rol y estado. | Solo lectura (la propia, o todas las de su comunidad si es líder/admin). **Todo cambio pasa por funciones.** |
| `community_invites` | Códigos de invitación. Se guarda el **hash SHA-256**, nunca el código. Caducidad, máx. usos, revocación. | Solo lectura para líder/admin. |
| `invite_attempts` | Registro de canjes fallidos/exitosos (límite: 5 fallos/15 min). | Nada. |
| `audit_logs` | Auditoría de acciones sensibles. | Nada (solo plataforma, vía servidor). |

## Funciones (la única vía de escritura sensible)
| Función | Quién | Qué hace |
|---|---|---|
| `create_invite(community, ttl_h, max_uses, label)` | líder/admin/plataforma | Genera código `XXXX-XXXX-XXXX`, devuelve el código **una sola vez** |
| `revoke_invite(invite)` | líder/admin/plataforma | Invalida un código |
| `redeem_invite(code)` | autenticado | Crea membresía `active` (auto-aprobación) o `pending` si la comunidad exige aprobación. Idempotente. Devuelve `{error}` para fallos de negocio (ver nota) |
| `decide_membership(id, approve)` | líder/admin/plataforma | Aprueba/rechaza una solicitud pendiente; no se puede decidir la propia |
| `revoke_membership(id, reason)` | admin (a cualquiera salvo sí mismo), líder (solo miembros), plataforma | Revoca acceso de inmediato |
| `leave_community(community)` | el propio usuario | Sale de la comunidad (`expired`) |
| `set_membership_role(id, role)` | solo plataforma | Asigna rol (`member`/`leader`/`admin`) |

> **Nota de diseño (lección aprendida):** en PL/pgSQL, lanzar una excepción deshace todo lo escrito en la función. Por eso `redeem_invite` *devuelve* `{error: ...}` en canjes inválidos: así el intento fallido queda registrado y el límite anti fuerza bruta funciona. Una prueba lo detectó.

## Estados de membresía
`pending → active | rejected`, `active → suspended | revoked | expired`, `suspended → active | revoked`, `expired → pending | active`. Solo `active` da acceso a datos (RLS). `rejected`, `revoked` y `suspended` no pueden reingresar con código; requieren decisión humana.

## Tablas implementadas (0002 — catálogo)
`categories` (globales, 13 sembradas; tipo producto/comida/servicio) + `category_translations` (es-CL, en) · `listings` (por comunidad; precio como entero + moneda tomada de la comunidad; atributos variables en JSONB ≤ 4 KB; búsqueda `search_tsv`) · `listing_media` (máx. 8 fotos; ruta `comunidad/publicación/archivo`) · `favorites` · bucket privado `listing-media` (5 MB; JPEG/PNG/WebP) con políticas por carpeta de comunidad.

Funciones nuevas: `publish_listing` (exige foto salvo servicios; comida exige ingredientes + declaración de alérgenos), `set_listing_status`, `renew_listing`, `set_available_today`, `expire_listings` (solo `service_role`), `search_listings` (acentos, plurales y typos; filtros; orden `recent`/`price_asc`; paginación por cursor), `delete_my_account`.

Reglas: el autor solo escribe columnas de contenido; estado, fechas, comunidad y autor cambian únicamente por funciones. Stock 0 ⇒ `out_of_stock`; reponer ⇒ `active`. Publicaciones duran 30 días (renovables).

**Nota de seguridad (Supabase):** las funciones nuevas en `public` reciben EXECUTE para `anon`/`authenticated` por defecto; las que son solo del servidor se revocan explícitamente (lo detectó una prueba con `expire_listings`).

**Pendiente:** al eliminar la cuenta se borran las filas, pero los archivos de Storage del usuario deben limpiarse con una tarea del servidor (Edge Function) — aún no implementada.

## Convenciones (todas las tablas)
UUID como clave · `timestamptz` en UTC · dinero como **entero en unidades menores + moneda ISO 4217** (nunca float) · FKs y checks · índices por (comunidad, estado, fecha) · `search_path` fijo en funciones `SECURITY DEFINER` · RLS activa en todas las tablas · privilegios mínimos (`revoke all` y `grant` explícito) · JSONB solo para atributos variables justificados · borrado lógico solo cuando se justifique.

## Planificado
- **F1 (hecho, ver arriba):** catálogo, fotos, favoritos y búsqueda. `listing_availability` (disponibilidad programada) pasa a F2.
- **F2:** `stores`, `community_units` (privadas), enlaces compartibles.
- **F3:** `orders` (estados solicitado→aceptado→reservado→entregado→confirmado), `ratings`, `conversations`, `conversation_participants`, `messages`, `notifications`, `notification_preferences`, `device_tokens`.
- **F4:** `wanted_posts`, `wanted_responses`, `reports`, `moderation_actions`, `user_blocks`.
- **F5:** `subscriptions`/entitlements a nivel de comunidad (el plan ya existe en `communities.plan`).

Reglas ya decididas para esas tablas: una publicación pertenece a una comunidad y su visibilidad exige membresía activa; el vendedor no puede escribir métricas; el stock/estado se valida en el servidor; los pedidos no mueven dinero (D6/D7).
