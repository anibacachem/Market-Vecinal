# Nuva — Inventario completo de funciones

> Todo lo que menciona el PDF, ordenado por módulo. Cada ítem lleva una **fase propuesta** que se confirma en el cuestionario (`DECISIONES.md`).
> Leyenda de fase: **MVP** = núcleo del PDF · **F2** = tras validar el núcleo · **F3** = futuro · **?** = a decidir.
> Alcance acordado: app **completa y profesional**, no básica; despliegue en días/semanas (ver Decisiones).

## 1. Cuenta, onboarding y autenticación

| Función | Fase |
|---|---|
| Una sola cuenta por persona (comprador + vendedor) | MVP |
| Onboarding breve: bienvenida → propuesta de valor → registro/login → verificación básica → ingreso por invitación → solicitud de acceso → aceptar términos/normas → perfil básico → marketplace | MVP |
| Login por email + código de un solo uso (OTP) | MVP |
| Sign in with Apple / Google | ? (Apple lo exige si hay login social) |
| Recuperación de acceso, cierre de sesión, revocación de sesiones | MVP |
| Eliminación de cuenta (requisito de tiendas) | MVP |
| Permisos (ubicación, cámara, notificaciones) solo cuando se necesitan | MVP |
| Perfil de residente, configuración de privacidad | MVP |

## 2. Comunidades y membresías

| Función | Fase |
|---|---|
| Comunidad = edificio, condominio, torre, villa, barrio delimitado, conjunto, otro tipo configurable | MVP |
| Datos de comunidad: nombre, tipo, país, región, ciudad, dirección privada, coordenadas opcionales, portada, estado, privacidad, reglas comerciales, invitaciones | MVP |
| Jerarquía (comunidad con subcomunidades/torres) | MVP |
| Un usuario en múltiples comunidades + selector de comunidad activa | MVP |
| Acceso a datos según **membresía vigente** (no solo la comunidad elegida en la UI) | MVP |
| Estados de membresía: pending, active, rejected, suspended, revoked, expired | MVP |
| Verificación residencial: código/QR temporal con **auto-aprobación por defecto**; aprobación manual opcional por comunidad (líderes vecinales voluntarios); revocación. Ver D12 | MVP |
| Rol "líder vecinal" (voluntario, opcional): aprueba accesos y modera ligeramente; el administrador del edificio puede serlo pero no es obligatorio | MVP |
| Cierre de venta dentro de la app: chat → pedido/reserva (solicitado→aceptado→reservado→entregado→confirmado por ambos) → calificación mutua → reporte de problemas; sin mover dinero (D6, D7) | MVP |
| Plan por comunidad con tramos de viviendas; entitlements en servidor; gratis en validación (D11) | MVP (infra) · cobro F2 |
| Códigos de invitación: vencimiento, límite de usos, revocación, anti-intentos masivos, almacenados de forma segura | MVP |
| Unidades residenciales privadas (`community_units`); nunca exponer n.º de depto | MVP |
| Alcance: mi edificio → mi condominio → comunidades cercanas autorizadas | MVP (2 primeros) · F3 (tercero) |

## 3. Navegación

5 destinos: **Explorar · Favoritos · Publicar · Mensajes · Perfil**.
Desde Perfil: Mi tienda, Mis publicaciones, Mis comunidades, Configuración, Seguridad, Privacidad, Soporte, Preferencias de notificaciones.
Deep links y universal/app links a publicaciones, tiendas e invitaciones (sin eludir controles de acceso de comunidades privadas) — MVP.

## 4. Experiencia del comprador

| Función | Fase |
|---|---|
| Home: selector de comunidad, buscador, categorías, **Disponible hoy**, emprendimientos activos, recientes, recomendaciones contextuales, acceso a solicitudes vecinales | MVP (recomendaciones contextuales simples) |
| Tarjeta de publicación: imagen, título, precio o "gratis", disponibilidad, nombre del vendedor, favorito | MVP |
| Búsqueda (título, descripción, categoría, tienda, etiquetas, disponibilidad) con Postgres FTS + pg_trgm; español, acentos, plurales, typos | MVP |
| Filtros y orden: recientes, precio, disponibilidad, categoría, tipo, condición | MVP |
| Paginación por cursor | MVP |
| Catálogos de vendedores / tiendas | MVP |
| Favoritos (+ aviso cuando una favorita vuelve a estar disponible) | MVP · aviso F2 |
| Contacto directo con vendedor | MVP (WhatsApp) |
| Historial de conversaciones | F2 (con chat interno) |
| Reportar publicaciones/usuarios, bloquear | MVP |
| Solicitudes "Estoy buscando" (ver §9) | F2 |

## 5. Tipos de publicación y atributos

Tipos: producto nuevo · producto usado · comida preparada · servicio · donación · intercambio · solicitud de comprador.
Formularios **dinámicos por categoría** (no un formulario único).

- **Generales:** id, comunidad, autor, tienda opcional, título, descripción, categoría, tipo, modalidad comercial, precio, moneda, fotos, estado, disponibilidad, fechas de publicación/actualización/vencimiento opcional, visibilidad.
- **Productos:** condición, stock, marca opcional.
- **Alimentos:** ingredientes, alérgenos declarados, disponibilidad diaria, venta por encargo, fecha de preparación, información sanitaria exigible.
- **Servicios:** modalidad de atención, horarios, precio fijo o cotización, duración estimada.
- **Donaciones:** disponibilidad, modalidad de retiro.
- **Intercambios:** disponibilidad, producto/servicio pedido a cambio.

**Categorías iniciales:** comida preparada, panadería, alimentos y bebidas, ropa, hogar, tecnología, mascotas, reparaciones, clases, plantas, regalos, intercambios. Categorías traducibles y configurables desde el panel.

**Ciclo de vida (estados):** draft → pending_review → active → paused / reserved / sold / out_of_stock / expired / rejected → archived. Transiciones validadas en backend. El dueño puede editar, pausar, duplicar, renovar, archivar. Las vencidas no aparecen como disponibles. Jobs programados para vencimientos y recordatorios. Sin notificación masiva por cada publicación nueva.

## 6. Experiencia del vendedor

| Función | Fase |
|---|---|
| Publicar sin crear tienda (vendedor ocasional) | MVP |
| Tienda vecinal opcional: nombre comercial, avatar, portada, descripción, categorías, horarios, abierto/cerrado, catálogo, modalidades de entrega, contactos autorizados, enlace compartible | MVP |
| Panel: resumen, publicaciones activas/agotadas, consultas, visualizaciones, gestión de disponibilidad, creación rápida, acceso a tienda, historial | MVP |
| Gestión de stock, productos por encargo, marcar agotado, reactivar recurrentes | MVP |
| Disponibilidad diaria + programar horarios (sin recrear la publicación a diario); distinguir disponibilidad del producto vs. de la tienda | MVP |
| Pausar, reactivar, duplicar publicaciones | MVP |
| Estadísticas (vistas y contactos); **no contar un contacto como venta**; distinguir interacción de ventas confirmadas | MVP básico · F2 avanzadas (Pro) |
| Promociones | F2 |
| Compartir publicaciones/tienda por WhatsApp | MVP |

## 7. Disponible hoy

Sección para consumo inmediato (almuerzos, pan amasado, empanadas, bebidas, repostería, última hora). Se prevé como la razón principal para abrir la app a diario. — **MVP**

## 8. Comunicación

- **MVP:** contacto por **WhatsApp** con consentimiento explícito del vendedor para compartir su número. Abstracción de canales de comunicación desde el inicio.
- **F2:** mensajería interna con Supabase Realtime: conversaciones ligadas opcionalmente a publicaciones, participantes autorizados, texto, estados de lectura, bloqueo, reportes, notificaciones, paginación, control de spam. Imágenes en fase posterior. **No prometer cifrado E2E** si no está implementado. Nadie ajeno accede a una conversación (admins solo por procedimiento justificado y auditado).

## 9. Solicitudes de compradores ("Estoy buscando")

Publicar una necesidad ("Busco almuerzo para hoy", "Necesito reparar una bicicleta", "Busco quien cuide mascotas", "Necesito una mesa usada"). Vendedores responden con oferta o contacto, sin saturar a todos con notificaciones. Estados: abierto, resuelto, vencido, cancelado. Control de spam y límite de frecuencia. Tablas: `wanted_posts`, `wanted_responses`. — **F2** (el PDF las excluye del primer MVP).

## 10. Notificaciones

Transaccionales y configurables. Eventos: nueva consulta · respuesta a una solicitud · aprobación de comunidad · favorita disponible de nuevo · recordatorio de vencimiento · mensajes internos · cambios relevantes en una publicación. Preferencias por categoría y comunidad; resúmenes diarios/semanales; **nunca** notificar cada publicación nueva; permiso pedido en contexto. Tecnología: Expo Notifications + APNs + FCM, tabla `device_tokens`. — MVP mínimo (aprobación, consultas) · F2 avanzado.

## 11. Moderación, seguridad y confianza

- Reportar publicación/usuario, bloquear usuario, ocultar contenido, suspender cuentas, revisar denuncias, registrar decisiones, canal de soporte. — **MVP**
- Categorías de productos prohibidos y restringidos; procedimientos ante fraude, acoso, suplantación, contenido ilegal, comercio no autorizado.
- No presentar la verificación residencial como garantía absoluta de seguridad.
- Moderación asistida por IA: **F3**, siempre con revisión humana.
- Backend: RLS en todas las tablas; solo miembros autorizados ven publicaciones privadas; solo dueños editan lo suyo; vendedores no alteran métricas; admins de comunidad solo su comunidad; bloqueados no inician interacciones; reportes visibles solo a responsables; membresías revocadas pierden acceso; roles privilegiados no modificables desde el cliente; **ninguna clave `service_role` en la app**; buckets privados + URLs firmadas de corta duración; validación cliente y servidor; rate limiting; auditoría; protección anti-abuso; revisión de archivos; eliminar EXIF de fotos.

## 12. Panel administrativo web (Next.js)

Gestión de comunidades · aprobación de membresías · invitaciones · gestión de residentes y publicaciones · reportes · moderación · suspensiones · estadísticas agregadas · auditoría · configuración de categorías · gestión de planes futuros. Roles separados: admin de comunidad vs. admin de plataforma; MFA en cuentas privilegiadas; sin acceso a chats privados salvo procedimiento auditado. — **MVP básico** (aprobar membresías, moderar, reportes) · resto F2.

## 13. Monetización

Gratis en validación. Arquitectura lista para: plan gratuito, vendedor Pro, vendedor Business, plan comunitario, publicaciones destacadas, comisiones (físicas), publicidad hiperlocal, marca blanca. **Sistema de entitlements validado en servidor.** Sin pagos ni suscripciones en el primer MVP. Después: RevenueCat (compras digitales), Mercado Pago/Transbank (transacciones físicas). Sin billetera ni custodia de fondos sin evaluación legal. Revisar políticas vigentes de Apple/Google. — F2/F3

## 14. Internacionalización

Inicia en **español de Chile**; preparar español internacional, inglés, portugués. Sin textos hardcodeados; monedas, formatos numéricos, fechas, zonas horarias, países, direcciones, categorías traducibles, reglas comerciales locales **separadas** de la lógica principal. — MVP (infra) 

## 15. Analítica (PostHog, respetando privacidad)

Eventos: onboarding_started/completed · community_join_requested/joined · marketplace_viewed · search_performed · listing_viewed/created/published/favorited · seller_contacted · wanted_post_created/resolved · report_submitted · seller_dashboard_viewed.
Medir: adopción por comunidad, usuarios activos, retención D1/D7/D30, publicaciones activas, vendedores activos, conversión a contacto, tiempo a primera publicación, conexiones comerciales por comunidad, tasa de reportes, disponibilidad comercial. Documentar definición de cada métrica. **No enviar** datos residenciales privados, contenido de mensajes ni datos personales innecesarios. — MVP

## 16. Diseño y accesibilidad

**Principios:** mobile first · privacy/security by design · accessibility first · utilidad comercial sobre red social adictiva · evitar patrones manipulativos · simple pero atractivo, fotos protagonistas.

**Personalidad:** cercana, moderna, minimalista, confiable, humana, comercial sin agresividad, tecnológica sin frialdad corporativa. Evitar diseños genéricos de marketplace.

**Paleta provisional (Soft Community del PDF, pensada para NIDU):** Primary #376D56 · Primary dark #285440 · Primary soft #E9F0E9 · Secondary #A9C6AD · Background #FAF8F3 · Surface #FFFFFF · Text primary #24352D · Text secondary #59675E · Border #DDE5DD · Success #28754A · Warning #946000 · Error #B42318 · Info #315F9D. *Pendiente de decisión para Nuva* (alternativa Urban Local/terracota).

**Sistema:** Manrope o Inter · espaciado 4/8 · radios 12–20 · iconos lineales · sombras sutiles · microinteracciones discretas · respetar "reducir movimiento" · modo claro/oscuro con tokens semánticos · validar contraste WCAG · sin glassmorphism indiscriminado.

**Componentes:** ProductCard, StoreCard, CommunitySelector, CategoryChip, SearchBar, PriceLabel, AvailabilityIndicator, FavoriteButton, ListingForm, EmptyState, ErrorState, LoadingSkeleton, BottomSheet, ConfirmationDialog, SellerDashboardCard, ReportDialog.

**Accesibilidad (WCAG 2.2 AA):** etiquetas para lectores, VoiceOver, TalkBack, áreas táctiles, contraste, navegación accesible, escalado de fuente, estados no dependientes del color, reducción de movimiento, errores comprensibles.

## 17. Rendimiento y offline

Carga inicial, listas largas, imágenes (compresión y redimensionado), consultas, caché, memoria, batería, datos móviles. Sin N+1; índices compuestos (comunidad, estado, categoría, fecha); caché de consultas y carga progresiva. Offline: ver datos ya almacenados solo si es seguro; **no confirmar** publicaciones/reservas/stock sin aceptación del servidor.

## 18. Base de datos

Tablas: profiles, communities, community_units, memberships, community_invites, stores, categories, category_translations, listings, listing_media, listing_availability, favorites, wanted_posts, wanted_responses, conversations, conversation_participants, messages, reports, moderation_actions, user_blocks, notifications, notification_preferences, device_tokens, subscriptions, audit_logs.
Reglas: UUID · FKs · unique/check constraints · índices · timestamps UTC · borrado lógico solo si se justifica · dinero como entero en unidades menores + moneda ISO 4217 (nunca float) · JSONB solo para atributos variables/config justificada · migraciones SQL versionadas · PostGIS solo cuando haya funciones geográficas.

## 19. Testing, entornos y despliegue

- **Tests obligatorios:** registro/login, verificación residencial, acceso autorizado, **aislamiento entre comunidades (probando peticiones directas al backend)**, crear/editar publicaciones, búsqueda, favoritos, disponibilidad, bloqueos, reportes, revocación de membresías, permisos admin, eliminación de cuenta, manejo de errores, estados vacíos, conectividad mala, accesibilidad. Jest + RN Testing Library + Maestro + pruebas de políticas RLS + integración backend. Una función no está terminada solo porque se ve bien.
- **Entornos:** development, staging, production (credenciales y BD independientes); `.env.example` sin secretos; builds dev/preview/prod; TestFlight y pruebas internas/cerradas de Google Play; política de privacidad, eliminación de cuenta, soporte y cuentas demo para revisión de tiendas.
- **CI/CD:** GitHub + GitHub Actions + EAS Build/Submit; Sentry; PostHog.

## 20. Alcance del MVP (según PDF)

**Incluye:** 1 Autenticación · 2 Comunidades privadas · 3 Invitaciones y membresías · 4 Perfil de residente · 5 Marketplace · 6 Categorías · 7 Buscador · 8 Publicaciones · 9 Fotografías · 10 Favoritos · 11 Catálogo de vendedores · 12 Disponibilidad · 13 Contacto autorizado por WhatsApp · 14 Reportes y bloqueos · 15 Panel admin básico · 16 Analítica fundamental · 17 Configuración de privacidad · 18 Eliminación de cuenta.
*Después de validar:* mensajería interna, solicitudes de compradores, notificaciones avanzadas.

**Excluido inicialmente:** billetera digital · procesamiento de pagos · sistema de reparto · carrito multivendedor · red social generalista · historias · reels · gamificación compleja · publicidad programática · recomendaciones con IA · marketplace público nacional · microservicios · suscripciones comerciales · reputación compleja.

**Criterios de aceptación del MVP:** residente se registra y pide acceso → admin aprueba/rechaza → residente autorizado publica con fotos → otros lo encuentran por búsqueda → comprador guarda y contacta → vendedor actualiza stock/disponibilidad → publicación agotada no aparece disponible → reportar/bloquear → admin modera → membresía revocada pierde acceso → datos aislados entre comunidades → funciona en iOS y Android → tests automáticos de flujos críticos → sin secretos admin en el cliente → documentación suficiente.

> ⚠️ Tensión a resolver: el PDF recomienda MVP acotado, pero el objetivo acordado es una app **completa y profesional** en días/semanas. Las decisiones de alcance están en `DECISIONES.md`.

## 21. Documentación a generar y mantener

README, PRD, ARCHITECTURE, DATABASE, SECURITY, DESIGN_SYSTEM, API, TESTING, DEPLOYMENT, ROADMAP, CHANGELOG, ADRs. Comprensible para fundadores sin experiencia avanzada en programación.

**Primera entrega del agente (según PDF):** resumen ejecutivo · PRD técnico · arquitectura · diagrama ER · matriz de permisos · modelo de amenazas · mapa de navegación · inventario de pantallas · sistema de diseño · backlog priorizado · plan por fases · estimación de costos · riesgos · decisiones pendientes · setup de entorno.
