# Nuva — Tu marketplace vecinal

App iOS/Android (React Native + Expo + Supabase) para que los residentes de un edificio o condominio descubran, ofrezcan, compren, vendan, regalen e intercambien productos y servicios dentro de su comunidad privada.

> Contexto del producto: [`CLAUDE.md`](CLAUDE.md) · Estudio de mercado (pitch): [`docs/product/ESTUDIO_Y_ANALISIS.md`](docs/product/ESTUDIO_Y_ANALISIS.md) · Funciones: [`docs/product/FUNCIONES.md`](docs/product/FUNCIONES.md) · Decisiones: [`docs/product/DECISIONES.md`](docs/product/DECISIONES.md)

## Estado (2026-12-19) — Fase 2 (chat, pedidos, moderación) escrita y probada en BD
Hecho y **verificado con pruebas automáticas** (124 en total: BD 86 · dominio 13 · validación 13 · diseño 2 · app 10; typecheck limpio; bundles iOS y Android generados; `expo-doctor` 20/20):
- Catálogo completo (Fase 1) y rediseño visual estilo Apple (barra translúcida, listas agrupadas, animaciones suaves, accesibilidad).
- **Base de datos**: conversaciones y mensajes con Realtime, pedidos/reservas con estados y stock, calificaciones, bloqueos, reportes y acciones de moderación, todo con RLS y 58 pruebas nuevas de aislamiento y permisos.
- **App**: bandeja de mensajes, chat, pedir/reservar, mis pedidos, calificar, reportar/bloquear, onboarding + términos, escáner QR y perfil rediseñado.

**Sin verificar todavía:** las pantallas nuevas **no se han visto en un dispositivo**; las migraciones 0003 y 0004 **aún no están aplicadas** en el proyecto Supabase remoto; Realtime, cámara/QR y subida de fotos requieren prueba real. El texto de términos es de trabajo. **Admin web** (`apps/admin`, Next.js) construido y compilando, pero **sin probar con login real**. **No implementado:** Sign in with Apple/Google, notificaciones push, SMTP propio.

## Estado — Fase 0: fundaciones
Hecho y **verificado** (se puede reproducir con los comandos de abajo):
- Esquema de base de datos del núcleo (comunidades, membresías, invitaciones, auditoría) con RLS y funciones RPC.
- 28 pruebas de aislamiento/permisos sobre Postgres local (PGlite): entre ellas, que un usuario de una comunidad no ve datos de otra, que no puede escribir membresías ni auto-promoverse, que los códigos de invitación caducan/se agotan/se bloquean tras 5 fallos.
- Paquetes compartidos con tests: `domain` (reglas de membresía), `validation` (zod), `design-tokens` (tema claro/oscuro con contraste WCAG AA verificado).
- App móvil que **empaqueta para iOS y Android** (`expo export`), con login email+código, navegación de 5 pestañas y la feature de referencia "unirse a una comunidad con código". `expo-doctor` 20/20, typecheck sin errores, 10 tests de la app.

**No verificado todavía** (requiere proyecto Supabase y/o dispositivo):
- Las migraciones corren en Postgres/PGlite, pero aún no contra un proyecto Supabase real (dev).
- El envío del código por correo, la sesión persistente y las pantallas en simulador/dispositivo.
- Sign in with Apple y Google (requieren build de desarrollo y credenciales; planificado en Fase 1).

## Estructura
```
apps/mobile        App Expo (Expo Router en src/app, código en src/{features,design-system,services,...})
apps/admin         Panel web Next.js (Fase 2, aún vacío)
packages/domain    Reglas de negocio puras (membresías, errores)
packages/validation Esquemas zod compartidos
packages/design-tokens Colores, espaciado, tipografía (tema)
supabase/migrations Migraciones SQL versionadas
supabase/tests     Pruebas de RLS/BD (vitest + PGlite)
docs/              Producto, arquitectura, seguridad, decisiones
```

## Comandos
Requisitos: Node ≥ 22 y pnpm.
```bash
pnpm install
pnpm typecheck      # todos los paquetes
pnpm test           # dominio, validación, tokens, app y base de datos (RLS)
pnpm test:db        # solo pruebas de base de datos
```
Para correr la app, ver [`docs/SETUP.md`](docs/SETUP.md).

## Documentación técnica
| Documento | Contenido |
|---|---|
| [`docs/product/PRD_TECNICO.md`](docs/product/PRD_TECNICO.md) | Requisitos técnicos, alcance y criterios de aceptación |
| [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) | Capas, flujos, entornos, costos |
| [`docs/architecture/DATABASE.md`](docs/architecture/DATABASE.md) | Diagrama ER y reglas de datos |
| [`docs/security/SECURITY.md`](docs/security/SECURITY.md) | Matriz de permisos y modelo de amenazas |
| [`docs/product/PANTALLAS_Y_NAVEGACION.md`](docs/product/PANTALLAS_Y_NAVEGACION.md) | Mapa de navegación e inventario de pantallas |
| [`docs/product/ROADMAP_Y_BACKLOG.md`](docs/product/ROADMAP_Y_BACKLOG.md) | Fases, backlog priorizado, riesgos |
| [`docs/TESTING.md`](docs/TESTING.md) | Estrategia de pruebas |
| [`docs/decisions/`](docs/decisions) | Registro de decisiones de arquitectura (ADR) |
