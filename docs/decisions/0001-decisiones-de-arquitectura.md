# ADR 0001 — Decisiones de arquitectura iniciales (2026-12-19)

## ADR-001 · Una sola base de código: React Native + Expo + TypeScript
**Contexto:** desarrollo con IA, iOS y Android con las mismas funciones. **Decisión:** una app, una función se escribe una vez. **Alternativas:** Flutter (mejor control visual, peor encaje con TS compartido y menos código de entrenamiento en Dart), nativo doble (duplica costo). **Consecuencias:** dependencia del ecosistema Expo; se compensa con `expo install`, `expo-doctor` y bundle en CI.

## ADR-002 · Supabase (Postgres + Auth + Storage + Realtime) y monolito modular
**Decisión:** toda la autorización en Postgres con RLS y funciones. Sin microservicios. **Consecuencias:** las pruebas de base de datos son críticas (ver ADR-005).

## ADR-003 · Escrituras sensibles solo mediante funciones `SECURITY DEFINER`
**Decisión:** `memberships`, `community_invites` y rastros de auditoría no se escriben desde el cliente. **Por qué:** impide auto-promoción y estados inválidos aunque la UI falle. **Consecuencia:** más SQL, pero reglas de negocio auditables y probadas.

## ADR-004 · Errores de negocio de canje devueltos como resultado, no excepciones
**Por qué:** en PL/pgSQL una excepción revierte el registro del intento fallido, lo que anulaba el límite anti fuerza bruta (detectado por las pruebas). **Consecuencia:** el repositorio de la app convierte `{error}` en `BackendFailure`.

## ADR-005 · Pruebas de RLS con PGlite (Postgres en memoria)
**Decisión:** probar migraciones y políticas localmente sin Docker, con un stub mínimo de Supabase (`supabase/tests/setup/supabase_stub.sql`). **Limitación:** no reemplaza probar contra un proyecto Supabase real; se hace en CI/staging cuando exista.

## ADR-006 · Cierre de venta dentro de la app, sin mover dinero (D6/D7)
Chat interno + pedido/reserva con estados + confirmación mutua + calificación. El pago con tarjeta se difiere con proveedores desacoplados.

## ADR-007 · Acceso por código con auto-aprobación y operación centralizada (D12)
El edificio no recibe trabajo extra: Nuva opera y modera; líderes vecinales voluntarios y aprobación manual son opcionales.

## ADR-008 · Plan por comunidad por tramos de viviendas (D11)
Entitlements a nivel de comunidad en el servidor; gratis durante la validación.
