# Changelog

## Barra sin etiquetas e iconos minimalistas (2026-12-20)
- Barra de pestañas flotante sin etiquetas en iOS y Android (el nombre sigue disponible para lectores de pantalla); Explorar pasa a icono de casa.
- Iconos de trazo redondeado y minimalista en toda la app mediante `design-system/Icon` (Feather, con MaterialCommunity para comida/ropa/mascotas); los rellenos activos (corazón, estrella) se mantienen.

## Filtros reducidos y favorito en la imagen (2026-12-20)
- Explorar: al desplazarse hacia abajo los filtros pasan a una versión reducida (círculos pequeños y chips) que aparece con animación suave y queda siempre visible bajo la cabecera.
- Detalle de publicación: el botón de favoritos pasa a la esquina inferior derecha de la imagen.

## Transiciones, títulos grandes y buscador nativo (2026-12-20)
- Transiciones animadas en toda la navegación (deslizar en Android, fundido con "reducir movimiento", modales desde abajo, gesto de volver desde cualquier punto en iOS).
- iOS: títulos grandes a la izquierda que al deslizar pasan a pequeños, centrados y sobre vidrio (nativo). Android: cabecera Material.
- Buscador nativo: iOS usa el círculo flotante de búsqueda sobre la barra de pestañas (la toolbar nativa queda tapada por la barra de pestañas). Android usa la búsqueda nativa de la barra superior.

## Notificaciones, "Estoy buscando", perfil del vendedor, compartir y gestión de líderes (2026-12-20)
- Migraciones 0008–0010: bandeja de avisos (`notifications`), tokens de dispositivo, preferencias por tipo; avisos por mensajes (sin contenido, agrupados por conversación), cambios de estado de pedidos y favoritas que vuelven a estar disponibles; solicitudes "Estoy buscando" (`wanted_posts`, `wanted_responses`, límites anti-spam); `list_community_members` para líderes; disparador de push vía pg_net + Vault.
- Edge Function `push` (Expo Push API): código en `supabase/functions/push`. **Pendiente de desplegar** junto con su secreto `PUSH_WEBHOOK_SECRET`.
- App: pantalla de notificaciones con preferencias y permiso en contexto, perfil público del vendedor (reseñas, publicaciones, ventas), compartir publicaciones e invitaciones con enlaces profundos, "Estoy buscando" (lista, crear, responder ofreciendo una publicación, resolver/cancelar), gestión de comunidad para líderes (aprobar/rechazar, quitar, crear y compartir código).
- Pruebas: 12 nuevas de BD (109 en total) y 3 de enrutado de notificaciones.

## Correcciones de prueba en dispositivos (2026-12-20)
- Avisos de moderación: advertir o retirar una publicación ahora entrega un aviso al vecino (migración 0007, tabla `user_notices`; no revela quién reportó).
- Perfil mostraba la comunidad duplicada: la lista de membresías no filtraba por usuario.
- Pedidos: las filas de chips ya no se estiran dentro del scroll. Mensajes/Explorar: el spinner solo aparece al tirar para actualizar.
- iOS: sin cabecera vacía en pestañas (título grande en el contenido). Android: iconos de pestañas (Material).

## [Formulario, multicategoría y lectura admin] 2026-12-20
### Añadido
- Selectores desplegables (hoja inferior nativa) para categoría, tipo, precio y estado; categoría con selección múltiple (hasta 3 del mismo tipo).
- Alérgenos: lista de 14 comunes + "Otro" con texto libre, multiselección.
- Contraste: campos con contorno visible (≥ 3:1), tarjetas con borde, chips con contorno.
- Migración 0005 (extra_category_ids + búsqueda por categorías adicionales) y 0006 (lectura de reportes, acciones y auditoría para el panel admin).
- 7 pruebas de BD nuevas.

## [Panel admin web] 2026-12-20
### Añadido
- `apps/admin` (Next.js 16 + Tailwind 4 + `@supabase/ssr`): login con correo y contraseña, roles (plataforma / líder / admin de comunidad), cola de reportes con evidencia congelada y resolución vía `resolve_report`, comunidades con miembros, aprobación, revocación, roles e invitaciones (código visible una sola vez), historial de moderación. Sin `service_role`; RLS decide todo. Textos en `src/messages/es-CL.ts`, pruebas vitest de lógica pura.
### Notas
- Limitaciones por RLS actual (reportes para admin de plataforma sin membresía, `audit_logs` ilegible, perfiles de pendientes): ver `apps/admin/README.md`.

## [Fase 2 — chat, pedidos y moderación] 2026-12-19
### Añadido
- Rediseño estilo Apple: tokens tipográficos, barra de pestañas translúcida, listas agrupadas, resortes críticamente amortiguados, hápticos puntuales, respeto de «reducir movimiento/transparencia».
- Migración 0003: conversaciones, mensajes (con Realtime), pedidos/reservas con estados, calificaciones y bloqueos.
- Migración 0004: reportes, evidencia, acciones de moderación y ocultamiento por bloqueo.
- Pantallas: bandeja de mensajes, chat, pedir/reservar, mis pedidos, calificar, reportar/bloquear, onboarding, términos (texto de trabajo), escáner QR, perfil rediseñado.
- Dominio de pedidos (`packages/domain/src/order.ts`) y validación de chat.
- 34 pruebas nuevas de BD (aislamiento, flujo completo, stock, bloqueos, reportes, permisos).
### Notas
- Un pedido solicitado o un contacto NO cuenta como venta: solo `completed`.
- El estado «reservado» se fusionó en `accepted` (ver ADR 0002).

## [Unreleased] — 2026-12-19
### Fase 1 (catálogo) — añadido
- Migración 0002: categorías (13), publicaciones (producto, comida, servicio, regalo, intercambio), fotos (bucket privado `listing-media`), favoritos, búsqueda en español con paginación por cursor, "Disponible hoy", renovación/expiración, eliminación de cuenta.
- 30 pruebas de aislamiento y reglas del catálogo (suite BD: 58).
- `packages/domain` (estados y reglas de publicación, dinero) y `packages/validation` (formulario dinámico por categoría).
- App: Explorar con búsqueda/filtros/scroll infinito, detalle con galería (URLs firmadas 15 min), favoritos, publicar/editar con fotos redimensionadas, "Mis publicaciones", perfil con editar nombre, salir de comunidad y eliminar cuenta.
### Corregido
- `expire_listings` quedaba ejecutable por usuarios autenticados (permiso por defecto de Supabase); revocado y probado.
### Pendiente de Fase 1
- Sign in with Apple/Google, escaneo QR, onboarding/términos, limpieza de archivos de Storage al eliminar cuenta, verificación en dispositivo y contra Supabase real.

### Fase 0 — añadido
- Monorepo pnpm (apps/mobile, apps/admin placeholder, packages/domain|validation|design-tokens, supabase/).
- Migración 0001: perfiles, comunidades, membresías, invitaciones con hash, intentos de canje, auditoría; RLS en todas las tablas; RPC `create_invite`, `revoke_invite`, `redeem_invite`, `decide_membership`, `revoke_membership`, `leave_community`, `set_membership_role`.
- Suite de pruebas de aislamiento/RLS (28) sobre Postgres local (PGlite).
- App móvil Expo SDK 58: login por email+OTP, tabs de navegación, unirse a comunidad con código (feature de referencia), tema claro/oscuro con tokens, i18n es-CL.
- CI en GitHub Actions (typecheck, tests, bundle iOS/Android).
