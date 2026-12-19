# Roadmap, backlog y plan por fases

Alcance acordado (D3): todo menos pagos con tarjeta. Calidad de producto desde el inicio (D13). Estimaciones: dedicación diaria alta, trabajo con IA; se recalibran al cerrar la Fase 1.

| Fase | Objetivo | Entregables | Estimación |
|---|---|---|---|
| **F0 Fundaciones** ✅ | Base segura y verificable | Monorepo, núcleo de BD con RLS + 28 pruebas, login OTP, navegación, unirse con código, CI, docs | hecha |
| **F1 Catálogo** | Ver y publicar | Categorías, publicaciones (todos los tipos), fotos (Storage + EXIF), búsqueda FTS, favoritos, "Disponible hoy", onboarding, términos, eliminación de cuenta, Apple/Google login, escaneo QR | ~1,5–2 sem |
| **F2 Vendedor y comunidad** | Tiendas y gestión local | Tiendas vecinales, disponibilidad y stock, panel vendedor, compartir/deep links, panel admin web (comunidades, invitaciones, aprobaciones, moderación básica), pantallas de líder vecinal | ~1,5–2 sem |
| **F3 Pedidos y chat** | Cerrar la venta dentro de la app | Chat Realtime, pedidos/reservas con estados, confirmación mutua, calificaciones, notificaciones push (Expo + APNs/FCM) y preferencias | ~1,5–2 sem |
| **F4 Confianza y solicitudes** | Seguridad social | "Estoy buscando", reportes, bloqueos, moderación completa y auditoría, filtros de contenido | ~1 sem |
| **F5 Plan y endurecimiento** | Listo para beta | Plan por comunidad (entitlements), analítica con privacidad, rate limiting en el borde, auditoría de accesibilidad, rendimiento, pruebas E2E (Maestro), revisión de seguridad | ~1–1,5 sem |
| **F6 Beta cerrada** | Piloto real | Builds de distribución (TestFlight / pruebas internas Android), política de privacidad, cuentas demo, piloto de 1 edificio | ~1 sem + piloto |

Total aproximado hasta beta: **6–8 semanas** (D14).

## Backlog priorizado (siguiente a hacer)
| Prio | Ítem | Fase | Criterio de aceptación |
|---|---|---|---|
| P0 | Aplicar migración 0001 en proyecto dev real y repetir la suite contra Supabase | F1 | Pruebas de aislamiento pasan en dev y staging |
| P0 | Tabla `categories` + `listings` con RLS y tests de aislamiento | F1 | Usuario de C1 no lee publicaciones de C2; miembro revocado pierde acceso |
| P0 | Storage de fotos (bucket privado, URLs firmadas, EXIF fuera) | F1 | Foto de C1 no accesible desde C2 ni sin sesión |
| P0 | Formulario dinámico de publicación por categoría | F1 | Campos específicos por tipo; validación zod cliente + servidor |
| P1 | Búsqueda español (FTS + pg_trgm + unaccent) y filtros | F1 | Acentos, plural y typos razonables; paginación por cursor |
| P1 | Apple / Google sign-in (build de desarrollo) | F1 | Login funcional en ambos sistemas; cumple políticas de tiendas |
| P1 | Eliminación de cuenta y de datos | F1 | Cascada probada; sesión revocada |
| P1 | Disponible hoy + disponibilidad programada | F1/F2 | Publicación agotada/vencida no aparece disponible |
| P2 | Fuente tipográfica Manrope, íconos finales, logo Nuva | F1 | Aprobado por diseño |
| P2 | Maestro E2E de login → unirse → explorar | F5 | Pasa en iOS y Android en CI |

## Deuda técnica conocida
- Tipos de BD escritos a mano en `packages/validation` (migrar a tipos generados por Supabase CLI cuando exista el proyecto).
- Estado de "comunidad activa" no persiste entre sesiones (en memoria).
- Sin límite por IP en el canje de códigos (solo por usuario).
- Componentes del design system mínimos; faltan los del PDF (ProductCard, StoreCard, CategoryChip, BottomSheet, etc.) — se crean con cada feature.

## Riesgos de producto
Masa crítica por comunidad · competidores directos en Chile · baja retención si falta oferta cargada · carga de moderación · cumplimiento legal de datos y alimentos. Mitigación: piloto en 1 edificio con 10–20 vendedores cargados antes de invitar compradores y métrica norte *conexiones comerciales útiles por comunidad por semana* (ver `ESTUDIO_Y_ANALISIS.md`).
