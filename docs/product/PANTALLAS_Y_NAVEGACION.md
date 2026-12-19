# Mapa de navegación e inventario de pantallas

Estado: ✅ implementada · 🟡 esqueleto/placeholder · ⬜ planificada (fase).

## Mapa
```
Raíz (guard por sesión)
├─ (auth)                         sin sesión
│   ├─ sign-in ✅                 email → envía código
│   └─ verify ✅                  código de 6–8 dígitos
└─ con sesión
    ├─ (app) — pestañas
    │   ├─ Explorar 🟡            comunidad activa + "Disponible hoy", categorías, buscador (F1)
    │   ├─ Favoritos 🟡           (F1)
    │   ├─ Publicar 🟡            formulario dinámico por categoría (F1)
    │   ├─ Mensajes 🟡            chat y pedidos (F3)
    │   └─ Perfil ✅              email, mis comunidades con estado, unirse, cerrar sesión
    └─ join (modal) ✅            código de invitación → activa / pendiente
```
Deep links (esquema `nuva://`, universal links más adelante) a publicaciones, tiendas e invitaciones sin eludir el control de acceso (F1/F2).

## Inventario por fase
| # | Pantalla | Fase | Notas |
|---|---|---|---|
| 1 | Bienvenida / propuesta de valor | F1 | Onboarding breve previo al login |
| 2 | Sign-in (email) ✅ | F0 | + Apple/Google en F1 (requiere build de desarrollo) |
| 3 | Verificar código ✅ | F0 | |
| 4 | Unirse con código/QR ✅ (código) | F0 | QR con cámara en F1 |
| 5 | Solicitud pendiente ✅ | F0 | Mensaje dentro de `join` |
| 6 | Términos y normas de la comunidad | F1 | Aceptación al ingresar |
| 7 | Selector de comunidad | F1 | Cuando hay más de una |
| 8 | Explorar (home) | F1 | Buscador, categorías, Disponible hoy, emprendimientos, recientes |
| 9 | Resultados de búsqueda y filtros | F1 | FTS español, orden por recientes/precio/disponibilidad |
| 10 | Detalle de publicación | F1 | Galería, vendedor, disponibilidad, reportar |
| 11 | Favoritos | F1 | |
| 12 | Crear/editar publicación (dinámico por tipo) | F1 | producto, comida, servicio, donación, intercambio |
| 13 | Mis publicaciones | F1 | pausar, duplicar, renovar, archivar |
| 14 | Perfil de vendedor / Tienda vecinal | F2 | Catálogo, horarios, abierto/cerrado, compartir |
| 15 | Panel vendedor | F2 | Resumen, stock, disponibilidad, consultas, estadísticas |
| 16 | Chat (lista y conversación) | F3 | Realtime, leído, bloqueo, reporte |
| 17 | Pedido/reserva (detalle y estados) | F3 | solicitado→aceptado→reservado→entregado→confirmado, calificación |
| 18 | Solicitudes "Estoy buscando" | F4 | Crear, responder, resolver |
| 19 | Reportar / Bloquear | F4 | |
| 20 | Notificaciones y preferencias | F3 | Por categoría y comunidad, resumen diario |
| 21 | Líder vecinal: solicitudes de acceso, invitaciones/QR | F2 | Aprobar/rechazar, crear y revocar códigos |
| 22 | Mis comunidades / salir ✅ (lista) | F0 | Acción "salir" en F1 |
| 23 | Configuración: privacidad, seguridad, idioma | F1 | |
| 24 | Soporte y eliminación de cuenta | F1 | Requisito de tiendas |
| 25 | Plan de la comunidad | F5 | Visible para admin de comunidad |

Panel web (F2): comunidades, membresías, invitaciones, moderación, reportes, auditoría, categorías, planes.

## Principios de UX
Una cuenta, dos modos (comprador/vendedor) sin elegir al registrarse · fotos protagonistas · tarjetas con poca información · permisos pedidos en contexto · estados vacíos/errores/carga en todas las listas · accesibilidad (VoiceOver/TalkBack, contraste AA, fuentes escalables, reducir movimiento).
