# Changelog

## [Unreleased] — 2026-12-19
### Añadido
- Monorepo pnpm (apps/mobile, apps/admin placeholder, packages/domain|validation|design-tokens, supabase/).
- Migración 0001: perfiles, comunidades, membresías, invitaciones con hash, intentos de canje, auditoría; RLS en todas las tablas; RPC `create_invite`, `revoke_invite`, `redeem_invite`, `decide_membership`, `revoke_membership`, `leave_community`, `set_membership_role`.
- Suite de pruebas de aislamiento/RLS (28) sobre Postgres local (PGlite).
- App móvil Expo SDK 58: login por email+OTP, tabs de navegación, unirse a comunidad con código (feature de referencia), tema claro/oscuro con tokens, i18n es-CL.
- CI en GitHub Actions (typecheck, tests, bundle iOS/Android).
