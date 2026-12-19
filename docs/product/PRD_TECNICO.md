# PRD técnico — Nuva

## 1. Resumen ejecutivo
Nuva es una app iOS/Android de comercio hiperlocal para comunidades residenciales privadas (edificios, condominios, villas) en Chile, con panel web de administración. Resuelve la dispersión de ofertas en grupos de WhatsApp: el residente abre Nuva y ve qué ofrecen sus vecinos hoy; el vecino emprendedor tiene una vitrina permanente. Detalle de mercado en `ESTUDIO_Y_ANALISIS.md`.

## 2. Usuarios y roles
Una cuenta por persona (comprador y vendedor). Roles de comunidad: `member`, `leader` (líder vecinal voluntario), `admin` (administrador de comunidad, sin obligaciones operativas). Plataforma: equipo Nuva (`platform_admins`). Permisos completos en `docs/security/SECURITY.md`.

## 3. Alcance (D3: todo menos pagos con tarjeta)
Incluye: autenticación, comunidades privadas con jerarquía, invitaciones y membresías, perfil, publicaciones (producto nuevo/usado, comida, servicio, donación, intercambio) con fotos y atributos dinámicos, categorías, búsqueda, favoritos, tiendas vecinales, disponibilidad y stock, "Disponible hoy", chat interno, pedidos/reservas con confirmación mutua y calificación, solicitudes "Estoy buscando", notificaciones configurables, reportes/bloqueos/moderación, panel admin, analítica de producto, plan por comunidad (entitlements), eliminación de cuenta, i18n.
Excluye: procesamiento de pagos, billetera, reparto, carrito multivendedor, red social generalista, historias/reels, gamificación, publicidad programática, recomendaciones por IA, marketplace público, microservicios.

## 4. Requisitos funcionales clave
- **RF-1 Acceso por comunidad:** el acceso a cualquier dato comunitario exige membresía `active` vigente, validada en la BD.
- **RF-2 Ingreso:** código/QR con caducidad y límite de usos; auto-aprobación por defecto; aprobación manual opcional por comunidad; revocación inmediata.
- **RF-3 Publicaciones:** ciclo de vida `draft → pending_review → active → paused/reserved/sold/out_of_stock/expired/rejected → archived`, transiciones validadas en backend; vencimientos y recordatorios por tareas programadas.
- **RF-4 Cierre de venta:** pedido con estados `solicitado → aceptado → reservado → entregado → confirmado por ambos`; el contacto no cuenta como venta; calificación mutua simple.
- **RF-5 Moderación:** reportar, bloquear, ocultar, suspender, registrar decisiones, soporte.
- **RF-6 Notificaciones:** por evento y comunidad, con resumen; nunca una por cada publicación nueva.
- **RF-7 Privacidad:** nunca exponer n.º de depto, dirección, email ni teléfono sin consentimiento.

## 5. Requisitos no funcionales
Seguridad por diseño (RLS, mínimo privilegio, auditoría) · privacidad (minimización, scrubbing en analítica/errores) · accesibilidad WCAG 2.2 AA · rendimiento (paginación por cursor, imágenes comprimidas, índices por comunidad/estado/categoría/fecha, sin N+1) · i18n (es-CL inicial) · mantenibilidad (módulos por dominio, tests, ADRs) · portabilidad (pagos y proveedores desacoplados).

## 6. Métricas de éxito
North Star: conexiones comerciales útiles por comunidad por semana. Adopción ≥ 30 % por comunidad, ≥ 10 vendedores y ≥ 30 publicaciones activas, retención D30 ≥ 25 %, primera publicación < 2 min, visita→contacto ≥ 10 %. Eventos en `FUNCIONES.md` §15.

## 7. Criterios de aceptación del producto (beta)
Un residente se registra, canjea un código y entra; un líder aprueba o rechaza (si aplica); un residente autorizado publica con fotos; otros lo encuentran; un comprador lo guarda y pide/reserva; el vendedor actualiza stock y disponibilidad; lo agotado no figura disponible; se puede reportar/bloquear; un admin modera; una membresía revocada pierde acceso; los datos de comunidades distintas están aislados (probado); funciona en iOS y Android; hay pruebas automáticas de los flujos críticos; no hay secretos administrativos en el cliente; existe documentación para mantener el proyecto.

## 8. Dependencias y supuestos
Supabase (Auth, Postgres, Storage, Realtime, Functions), Expo/EAS, GitHub Actions, Sentry y PostHog (Fase 5). Supuestos de negocio, precios y plazos son hipótesis de planificación (ver estudio).

## 9. Estado actual
Fase 0 completada y verificada localmente (ver `README.md`). Pendiente de verificar contra un proyecto Supabase real y en dispositivo.
