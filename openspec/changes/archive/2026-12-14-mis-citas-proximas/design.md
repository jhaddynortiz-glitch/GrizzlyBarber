# Design: mis-citas-proximas

## Context

- Citas creadas por `pago-qr`; reglas: el cliente lee solo las suyas. Índice `clientId ASC, date DESC` existente.
- `appointmentService` ya tiene `pickNextAppointment`, `appointmentStart/End`, `localDateKey`. `bookingService.toAppointment` convierte documentos.
- `SegmentedTabs` (Radix Tabs) y `BookingPass` (pase) ya existen; `business_config/shop` con la dirección; `mapsUrl`.
- Figma `269-10286` no disponible por el límite de la API; referencia de estilo: tarjeta `577-14637` (detalle de cita).
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** pestaña Próximas completa y en vivo; contenedor de pestañas listo para las otras dos tarjetas.

**Non-Goals:** cancelar, valorar, otras pestañas, citas pendientes de pago.

## Decisions

### D1. Consulta en vivo
`watchUpcomingAppointments(uid, now, onChange, onError)`: `onSnapshot(appointments where clientId == uid and date >= hoy orderBy date desc limit 50)` → `upcomingFrom(list, now)` (pura): `status == 'confirmed'` y fin > ahora, orden por inicio ascendente. Reloj de 1 minuto (`useNow`) para la cuenta regresiva y para retirar citas terminadas.

### D2. Cuenta regresiva (`countdownLabel(start, end, now)`, pura)
- `now >= start` y `now < end` → "En curso"
- mismo día: < 60 min → "Hoy en N min"; si no → "Hoy en N h" (redondeo hacia abajo)
- día siguiente → "Mañana"
- si no → "En N días" (diferencia de fechas de calendario locales)

### D3. Pestañas
`SegmentedTabs` controlado por `?tab=` (`proximas` por defecto, `completadas`, `canceladas`); al cambiar se actualiza la query con `replace`. Paneles de Completadas y Canceladas: `ComingSoon` compacto ("Disponible pronto").

### D4. `UpcomingAppointmentCard` (estilo 577-14637)
Bloque de fecha (mes abreviado + día), fecha larga, "16:00 hrs · 45 min", cuenta regresiva; barbero con foto 48 px, rango y rating (si `ratingCount > 0`) y sillón; servicio + descripción del catálogo; código; dirección + "Ver mapa"; desglose (Total, "Adelanto (Transferencia QR) − Bs 10", "Saldo en caja Bs 40 · Efectivo o tarjeta al finalizar"); nota de sellos; botón "Cancelar cita" `secondary` deshabilitado con `aria-describedby` → "La cancelación estará disponible pronto".
Datos del barbero y del servicio desde `useCatalog` (si el barbero ya no está activo se muestra solo su nombre guardado en la cita).

### D5. Formatos compartidos
`formatBs` y `formatTimeRange` existentes; el desglose del pase y de la tarjeta usa el mismo cálculo `balance = price − depositAmount` (helper `balanceOf`).

## Risks / Trade-offs

- **Límite de 50 citas futuras por cliente** → de sobra (ventana de 5 días).
- **Botón deshabilitado visible** → comunica que la acción existirá; se habilita en `cancelar-cita`.

## Migration Plan

Solo frontend; `npm run check`.

## Open Questions

Ninguna. El botón "Cancelar cita" deshabilitado hasta su tarjeta queda a aprobación del responsable en esta propuesta.
