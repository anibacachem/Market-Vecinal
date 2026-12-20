# Estrategia de pruebas

Una función no está terminada porque "se ve bien": está terminada cuando sus reglas están probadas.

| Nivel | Herramienta | Dónde | Qué cubre | Estado |
|---|---|---|---|---|
| Base de datos / RLS | vitest + PGlite | `supabase/tests` | Aislamiento entre comunidades, privilegios, invitaciones, revocación, auditoría, perfiles | ✅ 86 pruebas |
| Dominio | vitest | `packages/domain` | Estados y roles de membresía, parseo de errores | ✅ 13 |
| Validación | vitest | `packages/validation` | Códigos, email, OTP, contratos de respuesta | ✅ 13 |
| Tokens de diseño | vitest | `packages/design-tokens` | Contraste WCAG AA de textos en tema claro y oscuro | ✅ 2 |
| App (lógica) | vitest | `apps/mobile/src/**/*.test.ts` | Repositorio, mapeo de errores, almacenamiento seguro fragmentado | ✅ 10 |
| App (componentes) | React Native Testing Library | `apps/mobile` | Formularios y estados vacíos/error | ⬜ F1 |
| E2E | Maestro | `apps/mobile/.maestro` | Login → unirse → explorar (iOS y Android) | ⬜ F5 |
| Accesibilidad | manual + VoiceOver/TalkBack | dispositivos reales | WCAG 2.2 AA | ⬜ F5 |
| Contra Supabase real | la misma suite SQL | CI/staging | Paridad con PGlite | ⬜ F1 |

## Cobertura actual
Total: 168 pruebas automáticas (BD 93 · dominio 16 · validación 14 · diseño 2 · app 10 · admin web 33; suma real de la última ejecución). La BD se prueba en `supabase/tests/rls/` (`core`, `catalog`, `orders_chat`, `moderation`).

No verificado aún: la app en dispositivo con las pantallas de chat/pedidos/reportes, Realtime contra Supabase real, cámara/QR, y las migraciones 0003/0004 en el proyecto remoto.

## Comandos
```bash
pnpm test           # todo
pnpm test:db        # solo BD/RLS
pnpm typecheck
```

## Reglas
1. Cada tabla nueva trae su prueba de aislamiento (usuario de C1 no ve C2, anónimo no ve nada, revocado pierde acceso).
2. Cada función `SECURITY DEFINER` trae pruebas de permiso denegado y de caso feliz.
3. Los tests no se omiten ni se ajustan para que pasen: si fallan, se arregla la causa (así se detectó el error de la excepción en `redeem_invite`).
4. No se inventan resultados: el estado real está en CI.

## Limitaciones actuales
PGlite no es Supabase: el stub de `auth` y los roles son una aproximación. La verificación definitiva se hace contra un proyecto Supabase (dev/staging) en la Fase 1.
