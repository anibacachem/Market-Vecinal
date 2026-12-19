# Arquitectura

## Vista general
```
┌───────────────────────┐        ┌───────────────────────────────────────────┐
│ App móvil (Expo/RN)   │        │ Supabase                                  │
│  iOS + Android        │◄──────►│  Auth (OTP email, Apple, Google)          │
│  TypeScript estricto  │ HTTPS  │  PostgreSQL + RLS + funciones RPC         │
└──────────┬────────────┘        │  Storage (fotos, buckets privados)        │
           │ paquetes            │  Realtime (chat)  ·  Edge Functions (jobs)│
┌──────────▼────────────┐        └───────────────▲───────────────────────────┘
│ packages/ domain ·    │                        │ service_role (solo servidor)
│ validation · tokens   │        ┌───────────────┴───────────┐
└──────────▲────────────┘        │ Panel admin (Next.js, F2) │
           └─────────────────────┴───────────────────────────┘
```
**Monolito modular.** Sin microservicios. La lógica sensible vive en la base de datos y en Edge Functions; la app solo presenta y valida por comodidad.

## Capas (app móvil, `apps/mobile/src`)
| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Presentación | `app/` (rutas), `design-system/` | Pantallas y componentes sin lógica de acceso a datos |
| Aplicación | `features/<dominio>/hooks.ts` | Casos de uso con TanStack Query (caché, estados de carga/error) |
| Dominio | `packages/domain` | Reglas puras y tipos (membresías, errores de negocio) |
| Acceso a datos | `features/<dominio>/repository.ts` | Única capa que habla con Supabase; valida respuestas con zod |
| Infraestructura | `services/`, `lib/` | Cliente Supabase, almacenamiento seguro, i18n |

Regla: un componente nunca llama a `supabase` directamente.

## Feature de referencia: "unirse a una comunidad"
Sirve de plantilla para las demás features (copiar el patrón):
`join.tsx` (pantalla) → `useRedeemInvite` (hook) → `redeemInvite` (repositorio: normaliza el código, llama RPC, valida con zod, traduce errores) → `redeem_invite` (SQL: transacción, hash, límites, auditoría) → RLS decide qué ve el usuario después.
Cubierta por: pruebas SQL (`supabase/tests`), tests del repositorio y de mensajes de error (`apps/mobile`), tests de normalización (`packages/validation`).

## Flujos clave
1. **Registro/login:** email → `signInWithOtp` → código de 6 dígitos → `verifyOtp` → sesión guardada en SecureStore (fragmentada por el límite de tamaño) → el layout raíz redirige a las pestañas.
2. **Ingreso a comunidad:** código/QR → `redeem_invite` → `active` (auto-aprobación) o `pending` (si la comunidad exige aprobación; líder/admin decide con `decide_membership`).
3. **Revocación:** `revoke_membership` → RLS corta el acceso en la siguiente consulta.

## Entornos y despliegue
dev · staging · production con proyectos Supabase y credenciales independientes (ver `docs/SETUP.md`). CI en GitHub Actions: typecheck, tests (incluye RLS) y bundle iOS/Android en cada PR. Distribución: EAS Build (perfiles development/preview/production), TestFlight y pruebas internas de Google Play. Migraciones: dev → staging → producción con aprobación.

## Internacionalización y escalabilidad regional
es-CL inicial con i18next; moneda/país/zona horaria por comunidad; dinero en enteros; categorías traducibles; reglas locales separadas del núcleo; proveedores de pago desacoplados (pagos con tarjeta fuera de alcance por ahora).

## Costos de infraestructura estimados (piloto, USD)
Supabase Free/Pro $0–25/mes · EAS $0–50/mes · hosting admin $0–20 · analítica/errores $0–30 · correo transaccional $0–20 · Apple $99/año · Google $25 único · dominio $10–30/año. Precios y límites a confirmar al contratar (estimación del estudio de mercado).

## Riesgos técnicos
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Error en una política RLS expone datos | Crítico | Pruebas de aislamiento obligatorias en cada tabla; revisión en CI |
| Cambios de versión de Expo/RN rompen dependencias | Medio | Versiones fijadas por SDK, `expo install`, `expo-doctor` y bundle en CI |
| Límites del plan gratuito de Supabase | Medio | Monitorear; pasar a Pro antes del piloto con carga real |
| Entrega de correos OTP (spam/retrasos) | Alto | SMTP propio con dominio verificado antes de la beta |
| Abuso (spam, cuentas falsas) | Medio | Límites de Auth, rate limiting en el borde, reportes y moderación |
| Dependencia de un solo desarrollador + IA | Medio | Documentación, ADRs, tests como red de seguridad |
