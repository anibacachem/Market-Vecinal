# ADR 0002 — Pedidos, bloqueos y moderación

**Estado:** aceptada · 2026-12-19

## Decisiones
1. **Estados del pedido:** `requested → accepted → delivered → completed`, más `rejected` y `cancelled`. «Reservado» se fusiona con `accepted` (aceptar reserva la unidad o descuenta stock). Menos estados = menos errores y una UI más simple.
2. **Solo `completed` cuenta como venta** (regla 9): contactar, preguntar o pedir no son ventas.
3. **Todo cambio pasa por funciones `SECURITY DEFINER`**; las tablas solo tienen políticas de lectura para participantes con membresía vigente. El cliente nunca inserta ni actualiza directamente.
4. **Sin dinero en la app:** el método de pago es una nota acordada en persona.
5. **Bloqueos como política restrictiva sobre `listings`**: un bloqueo oculta publicaciones en ambos sentidos y corta mensajes y pedidos nuevos. `users_blocked` solo responde si quien consulta es una de las partes (no sirve para sondear).
6. **Reportes con evidencia congelada** (copia de la publicación o de los últimos 10 mensajes), límite de 20 reportes por día y moderadores que no pueden resolver reportes sobre sí mismos.
7. **Mensajes:** límite de 20 por minuto; no hay cifrado extremo a extremo y la app no lo promete.

## Consecuencias
- Las reglas viven en el servidor y se prueban en `supabase/tests/rls/orders_chat.rls.test.ts` y `moderation.rls.test.ts`.
- Falta panel de moderación en UI (se hará en el admin web).
