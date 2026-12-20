# Nuva — "Tu marketplace vecinal"

Contexto permanente para el desarrollo. Detalle: `docs/product/ESTUDIO_Y_ANALISIS.md` (mercado, negocio, pitch), `docs/product/FUNCIONES.md` (inventario de funciones), `docs/product/DECISIONES.md` (decisiones tomadas con el equipo).

## Producto
Marketplace hiperlocal para comunidades residenciales (edificios, condominios, villas) en Chile, iOS + Android + panel admin web. Residentes compran, venden, regalan, intercambian y solicitan productos/servicios dentro de su comunidad privada. Una cuenta = comprador y vendedor. Pregunta guía: **"¿Qué ofrecen mis vecinos hoy?"**. Nombre de marca: **nuvi** (decidido 2026-12-19 con los assets entregados por el usuario; antes "Nuva"; el PDF origen decía NIDU, ignorar). Los identificadores técnicos (`cl.nuva.app`, scheme `nuva`, paquetes `@nuva/*`) se mantienen por ahora.
La app descubre la oferta; WhatsApp concreta la compra (al inicio). Sin pagos ni custodia de dinero.

## Stack (decidido)
- **App:** React Native + Expo (SDK estable) + TypeScript `strict`, Expo Router, Reanimated, Gesture Handler, Expo Image, SecureStore, SQLite (solo si hace falta), TanStack Query (estado remoto), Zustand (solo estado global imprescindible), React Hook Form + Zod, i18next.
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions), RLS en todo, migraciones SQL versionadas. PostGIS solo cuando haya funciones geográficas.
- **Admin web:** Next.js + TypeScript + Tailwind, componentes accesibles, permisos admin independientes.
- **Infra/calidad:** monorepo pnpm, GitHub + Actions, EAS Build/Submit, Sentry, PostHog (privacidad), Jest, RN Testing Library, Maestro, tests de RLS. Entornos dev / staging / prod separados.
- Usar versiones estables y compatibles; **verificar docs oficiales antes de instalar**. No añadir librerías innecesarias.

## Estructura del repo
```
apps/mobile (app/, src/{features,components,design-system,hooks,services,repositories,stores,schemas,utils,localization}, assets, tests)
apps/admin
packages/{domain,types,validation,config,design-tokens}
supabase/{migrations,functions,tests,seed.sql}
docs/{architecture,product,security,decisions}
.github/workflows
```
Organizar por **features/dominios**. No mezclar presentación, acceso a datos y reglas de negocio en un componente. Archivos pequeños.

## Arquitectura
Monolito modular. Capas: presentación · aplicación · dominio · acceso a datos · infraestructura. Repositorios/servicios desacoplados. **Sin microservicios.** Lógica sensible en el servidor. Transacciones donde haga falta consistencia; operaciones reintentables idempotentes. El eje del modelo de datos es la **comunidad**.

## Reglas no negociables
1. **Aislamiento por comunidad**: acceso según membresía vigente validada en backend (RLS), nunca por el selector de la UI. Debe haber tests que intenten leer datos de otra comunidad directo contra el backend.
2. Ningún secreto/`service_role` en el cliente. Privilegios y roles nunca modificables desde el cliente.
3. Dinero = entero en unidades menores + moneda ISO 4217. Fechas UTC. IDs UUID. Nada de floats para dinero.
4. i18n desde el origen (inicia en es-CL); cero textos hardcodeados; reglas de Chile separadas de la lógica central.
5. Privacidad: nunca exponer n.º de depto, dirección, email ni teléfono sin consentimiento. GPS no prueba residencia. Quitar EXIF. Buckets privados + URLs firmadas cortas. No mandar datos residenciales ni mensajes a analítica.
6. Moderación desde el MVP (reportar, bloquear, suspender, auditoría) — requisito de Apple.
7. Accesibilidad WCAG 2.2 AA (VoiceOver/TalkBack, contraste, fuentes escalables, reducir movimiento).
8. No inventar resultados de pruebas, no declarar éxito con errores pendientes, no pasar datos simulados por reales. Una función no está terminada solo porque se ve bien.
9. No contar un contacto como venta. No prometer cifrado E2E si no existe.
10. Pedir aprobación antes de operaciones destructivas o despliegues a producción. No eliminar funcionalidad ni sobrescribir configuración importante sin autorización.

## Forma de trabajo
Fases incrementales, cambios pequeños y verificables. Antes de codear: inspeccionar repo, dependencias, docs oficiales, riesgos; presentar plan y decisiones que requieran aprobación. Al cerrar cada fase entregar: resumen de cambios, archivos, migraciones, dependencias, pruebas ejecutadas con resultados reales, cómo ejecutar, riesgos y próximos pasos. Mantener CHANGELOG, ADRs y docs (README, PRD, ARCHITECTURE, DATABASE, SECURITY, DESIGN_SYSTEM, API, TESTING, DEPLOYMENT, ROADMAP) comprensibles para fundadores sin experiencia en programación.

Desarrollo hecho con IA: priorizar patrones consistentes, una feature de referencia bien hecha que se copie, specs cortas por feature y tests E2E (Maestro) para que una función se verifique sola. Una sola base de código = una función se escribe una vez para iOS y Android.

## Decisiones clave vigentes (detalle en docs/product/DECISIONES.md)
- Alcance: todo menos pagos. Cierre de venta como **pedido/reserva dentro de la app** (chat interno, estados, confirmación mutua, calificación), sin mover dinero; pago acordado en persona (efectivo/transferencia/link externo). Pago con tarjeta: fase posterior, arquitectura desacoplada.
- Acceso: código/QR con auto-aprobación por defecto; aprobación manual opcional por comunidad. **El administrador del edificio no debe recibir trabajo extra**; Nuva opera y modera; líderes vecinales voluntarios opcionales.
- Monetización: plan **por comunidad** por tramos de viviendas; gratis en validación; entitlements en servidor.
- Login: email+OTP, Apple, Google. Marca: Nuva, estilo lila pastel + blanco (cambio 2026-12-19; antes terracota). Comida: declaración + alérgenos + aviso legal.

## Estado y comandos
Fase 0 hecha (ver `README.md` y `docs/product/ROADMAP_Y_BACKLOG.md`). Comandos desde la raíz: `pnpm typecheck`, `pnpm test`, `pnpm test:db`. pnpm vive en `~/.local/bin` (agregar al PATH). Para una feature nueva, copiar el patrón de `apps/mobile/src/features/communities` (pantalla → hook → repositorio con zod → RPC/RLS) y su prueba de aislamiento en `supabase/tests`. En Expo, instalar siempre con `pnpm exec expo install` y consultar la documentación oficial de la versión (SDK 58) antes de usar APIs.

## Alcance
Objetivo acordado: app **completa y profesional**, desplegada en días/semanas — más amplia que el MVP del PDF. Qué entra en cada fase: ver `docs/product/DECISIONES.md`. Excluido salvo decisión explícita: billetera, procesamiento de pagos, reparto, carrito multivendedor, red social, historias/reels, gamificación, publicidad programática, IA de recomendación, mercado público nacional, microservicios.

## Marca (provisional)
Nombre Nuva · tono cercano, moderno, minimalista, confiable. Paleta/slogan sin decidir (ver FUNCIONES §16). Verificar INAPI/dominios/tiendas.
