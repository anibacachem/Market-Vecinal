# Changelog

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
