# Nuva — Decisiones del proyecto

Registro vivo de las decisiones tomadas en el cuestionario. Cada una indica fecha y estado.

## Ronda 1 — 2026-12-18

| # | Tema | Decisión | Estado |
|---|---|---|---|
| D1 | Framework | React Native + Expo + TypeScript + Supabase (una sola base de código iOS/Android) | Decidido |
| D2 | Nombre | **Nuva** — "Tu marketplace vecinal" (el PDF decía NIDU; verificar INAPI/dominios/tiendas) | Decidido |
| D3 | Alcance del primer despliegue | **Todo menos pagos**: núcleo del PDF + chat interno + solicitudes "Estoy buscando" + notificaciones configurables + estadísticas avanzadas + promociones + planes Pro con entitlements + panel admin completo. Sin procesamiento de pagos ni custodia de fondos. | Decidido |
| D4 | Verificación residencial | Código/QR de invitación (vencimiento + límite de usos). Aprobación humana opcional por comunidad (ver D12, que ajusta esta decisión) | Decidido (ajustado por D12) |
| D5 | Login | Email + código OTP, Sign in with Apple y Google | Decidido |
| D6 | Cierre de la venta | **Pedido/reserva dentro de la app**: chat interno + flujo con estados (solicitado → aceptado → reservado → entregado → confirmado por ambos) + calificación mutua simple + reporte de problemas. Nuva registra y media, **sin mover dinero**. Ver investigación abajo. | Decidido |
| D7 | Medios de pago del pedido (v1) | Efectivo/transferencia al entregar y link de pago externo del vendedor; el vendedor declara qué acepta. **Pago con tarjeta integrado queda para una fase posterior** (arquitectura preparada: proveedores de pago desacoplados, `orders` con campo de método de pago). | Decidido |
| D8 | WhatsApp | Se descarta como canal principal; el contacto es el chat interno. Un botón de WhatsApp opcional queda a evaluar (aumenta la fuga). | Por confirmar |

## Ronda 2 — 2026-12-18

| # | Tema | Decisión | Estado |
|---|---|---|---|
| D9 | Dirección visual | **Urban Local — terracota** (comercial, cálida, cotidiana; se distingue de MITI sage/azul). Paleta exacta y logo por definir. | Decidido |
| D10 | Comida preparada | Declaración del vendedor (ingredientes, alérgenos) + aviso legal visible + reportes. Nuva no verifica permisos sanitarios. Revisar con asesoría legal. | Decidido |
| D11 | Planes de pago | **Plan por comunidad, por tramos de viviendas** (ej. hasta 50 / 150 / 300 / +300; rango de referencia del PDF $9.990–$29.990/mes, a validar), contratado por el administrador o comité. Vecinos y vendedores gratis. **Gratis durante la validación**; entitlements a nivel de comunidad en el servidor (`communities.plan`). Pro por vendedor queda como posible extra futuro, no en v1. | Decidido |
| D12 | Operación de comunidades | **Nuva opera; el edificio no trabaja.** (a) Nuva crea la comunidad y modera el contenido centralmente. (b) Acceso por código/QR de invitación: **auto-aprobación por defecto** (cero tareas para el administrador; solo reparte el código/QR una vez). (c) Aprobación manual opcional por comunidad, ejecutada por **líderes vecinales voluntarios** (el administrador puede serlo, pero no es obligatorio). (d) El administrador es canal y eventual pagador, no operador. | Decidido |

> Ajuste a D4: la aprobación del administrador pasa de obligatoria a **opcional por comunidad**; por defecto, código/QR con vencimiento y límite de usos + revocación.

## Ronda 3 — 2026-12-18

| # | Tema | Decisión | Estado |
|---|---|---|---|
| D13 | Equipo y calidad | El usuario construye solo, con IA y con Claude como apoyo continuo. **No es un MVP desechable: producto funcional desde el principio**, con seguridad, escalabilidad y las reglas de una app profesional (RLS, tests, accesibilidad, i18n, moderación). Dedicación semanal sin precisar. | Decidido |
| D14 | Plazo | Sin fecha comprometida. Estimación de trabajo: beta cerrada (TestFlight / pruebas internas de Google Play) en ~6–8 semanas con dedicación diaria alta, trabajando por fases semanales con entrega verificable. Se ajusta tras la primera fase. | Estimado |
| D15 | Piloto | **1 edificio conocido**, con 10–20 vendedores cargados antes de invitar compradores; luego 3–5 comunidades. | Decidido |
| D16 | Entornos y cuentas | Ahora: **dev y staging** (proyectos Supabase separados). **Producción queda pendiente** hasta abrir Apple Developer (US$99/año) y Google Play Console (US$25); sin esas cuentas no hay TestFlight ni publicación. Abrirlas pronto (la verificación de Apple puede tardar días). | Decidido |
| D17 | Primera entrega | Docs técnicos (PRD técnico, ER, matriz de permisos, modelo de amenazas, mapa de pantallas, backlog, plan por fases) + esqueleto del monorepo + **1 feature de referencia**: auth + comunidades + membresías con RLS y tests de aislamiento. | Decidido |

## Pendientes fuera del código
- Abrir cuentas Apple Developer y Google Play Console (a nombre de persona o empresa: decidir).
- Verificar marca Nuva en INAPI, dominio y nombres en tiendas.
- Acuerdo de fundadores con el socio (participación, propiedad intelectual, aportes, salida).
- Asesoría legal: datos personales (Ley 19.628 / 21.719), términos de intermediación, comida preparada.
- Elegir el edificio piloto.

## Investigación D11/D12: precios y administración en apps comparables

**Hallazgos (fuentes secundarias, no verificadas con los proveedores):**
- **Software de administración (ComunidadFeliz, Unitify):** vende al **administrador/comunidad**, no al residente; la app es gratis para residentes. Unitify (Chile) publica planes por unidad: US$0 / US$1 / US$3 por unidad al mes con 30 días de prueba; ComunidadFeliz cobraba ~$13 CLP por unidad en 2019 (dato antiguo). ComunidadFeliz fue adquirida por Visma según CB Insights (ene-2026; sin verificar).
- **Nextdoor:** gratis para vecinos; no cobra por comunidad ni por vendedor en el marketplace; ingresos por publicidad local. Los barrios los gestionan **líderes y moderadores vecinos voluntarios** (>210.000 voluntarios) que pueden verificar miembros y moderar; los casos graves los ve el equipo de la plataforma.
- No se encontró información pública de Vecinity ni Dindop (precios, verificación, administración).

**Lectura para Nuva:**
1. Cobrar por comunidad tiene lógica (modelo de ComunidadFeliz/Unitify; el PDF ya lo contemplaba, prioridad *media*), pero implica ciclo de venta lento (comité, asamblea, gasto común) y que Nuva dependa del administrador para generar ingresos.
2. El administrador es buen **canal** (reparte el código/QR, da legitimidad), pero malo como **operador**: es trabajo extra. Nextdoor lo resuelve con vecinos voluntarios y moderación central.

## Investigación D6: ¿cómo evitan otras apps perder el control de la transacción?

**Hallazgos (búsqueda web, dic-2026; fuentes secundarias, no verificadas con los proveedores):**
- **Vinted:** la protección al comprador solo existe si se paga dentro de la app (cargo obligatorio al comprador). Mover la conversación fuera se trata como señal de alerta y se pierde la protección.
- **Facebook Marketplace y Nextdoor:** según Which? (Reino Unido, 2024) no ofrecen protección al comprador; Nextdoor no procesa pagos, comprador y vendedor coordinan retiro y pago por su cuenta.
- **Fuga de plataforma (disintermediation/leakage):** las plataformas retienen transacciones ofreciendo servicios difíciles de replicar fuera (pago en garantía, seguro, resolución de disputas, agenda) y reforzando la confianza y seguridad; también moderan/filtran el chat para detectar intentos de sacar la conversación (teléfonos, "evitar comisiones"). La evidencia es dispar: en Airbnb se estima ~5,4 % de transacciones fuera de la plataforma en un estudio de Austin; en un estudio de limpieza de hogares casi no hubo fuga.
- No se encontraron datos específicos de Wallapop.

**Conclusión para Nuva:**
1. La intuición del usuario es correcta: si la conversación y el cierre ocurren en WhatsApp, Nuva no ve qué pasó, no puede mediar ni medir ventas reales (el PDF mismo exige no confundir contactos con ventas).
2. Pero en un edificio, forzar el pago dentro de la app es difícil y riesgoso al inicio: los vecinos se ven en persona, pagan en efectivo/transferencia, el pago en línea exige Mercado Pago/Transbank, cumplimiento y soporte, y el PDF recomienda **no** procesar pagos en el primer lanzamiento. Cobrar comisión temprano empuja a la fuga.
3. **Camino intermedio propuesto:** que toda la conversación y el cierre queden **dentro de la app sin mover dinero**: chat interno como canal principal + flujo de *pedido/reserva* con estados (solicitado → aceptado → reservado → entregado → confirmado por ambos) + calificación mutua simple + historial y reporte de problemas. Así Nuva controla el ciclo, mide ventas reales, puede mediar y modera, y deja el pago en línea como opción de una fase posterior.
