# Design: reservas-y-cancelaciones

## Context

- `/admin/reservas` usa `AdminSectionPage` ("Pantalla en construcción"), con la tarjeta en `CARD_BY_SECTION`.
- `reviewPayment` ya acepta al admin (`resolveActorForAppointment` + `asAdmin`) y audita con `auditIfAdmin`.
- `cancelAppointment` del cliente deja `depositStatus: 'refund_pending'` (y la orden `payments/{orderId}` en `refund_pending`). Nadie la pasa a `refunded` salvo la cancelación del barbero (que devuelve en el acto). `depositLabel` ya muestra "Adelanto devuelto · Bs X" para `refunded`.
- Usuarios (`getAdminClients`) es el patrón a seguir: Function de solo lectura, filtrado y paginado en el servidor, página con buscador con espera, chips, tarjetas, "Ver más", esqueleto, vacío y error.
- No hay frame propio (decisión 2026-12-15): se combina la lista de Usuarios (`40-7060`) con la tarjeta de cita de la Agenda (`37-7392`). Antes de implementar se leen esos frames con el conector de Figma.

## Decisions

### D1. `getAdminBookings` (solo lectura)
`functions/src/admin/bookings.ts`, registrada con `requireAdmin`.
- Entrada: `{ filter: 'incidents' | 'all' | 'cancelled' | 'no_show', query?: string, cursor?: number }` validada con zod (como `clients.ts`).
- Lee `appointments` cuyo `status` está en `confirmed, payment_review, completed, cancelled, no_show` (excluye `awaiting_payment` y `expired`; también las canceladas con `cancellation.released`, que el cliente soltó sin pagar).
- Funciones puras: `isIncident`, `matchesBooking(query)` (normaliza tildes; el código se compara con y sin `#GB-`), `filterBookings`, `sortBookings` (fecha y hora, más reciente primero), `pageBookings` (20 por página, `cursor` = desplazamiento), `incidentCounts` → `{ paymentReview, refundPending }`.
- Respuesta: `{ items: AdminBookingRow[], nextCursor: number | null, counts }`. `AdminBookingRow` solo con lo que muestra la tarjeta (sin datos de pago del QR ni teléfonos).
- Trade-off: lee las citas listables en cada llamada (igual que Usuarios). Para el volumen de una barbería es aceptable; si crece, se pasa a consultas por índice.

### D2. `markRefundDone`
`functions/src/booking/refund.ts`, función pura `refundDecision(depositStatus)` → `mark | noop | error`, y `markRefundDone(db, adminId, appointmentId)` en una transacción: actualiza la cita (`depositStatus: 'refunded'`, `refundedAt`, `updatedAt`), la orden `payments/{orderId}` (`status: 'refunded'`, si existe) y crea la entrada `mark-refund-done` en `adminLog` con `logAdminAction(..., tx)`. `noop` si ya estaba `refunded` (no registra de nuevo).

### D3. Pantalla
`src/pages/admin/AdminBookingsPage.tsx` y `src/components/admin/bookings/` (`BookingCard`, `RefundConfirmSheet`). Filtro en la URL (`?filtro=todas|canceladas|no-show`; sin parámetro = Incidencias) para que el enlace del Resumen abra Incidencias. Buscador con espera de 300 ms como Usuarios. La tarjeta reutiliza `PaymentReviewPanel` para "Por verificar", pasando `asAdmin` (el servicio `reviewPayment` gana ese parámetro opcional); el comprobante usa el `receiptUrl` existente (Storage ya deja leer al admin). Tras aprobar, rechazar o marcar la devolución se recarga la lista desde la primera página.

`RefundConfirmSheet`: `BottomSheet` "¿Ya devolviste Bs X a <cliente>?" con "Sí, marcar como devuelta" / "Cancelar", porque la acción no se deshace.

### D4. Acciones pendientes en el Resumen
`getAdminSummary` no cambia. La pestaña Caja llama a `getAdminBookings({ filter: 'incidents' })` solo por `counts` y muestra el bloque `PendingActionsCard` (estilo de tarjeta del Resumen) con un `Link` a `/admin/reservas`.

### D5. Servicio y ruta
`src/services/adminBookingsService.ts` (`listAdminBookings`, `markRefundDone`). Ruta `reservas` → `AdminBookingsPage`; se quita de `CARD_BY_SECTION`.

## Risks / Trade-offs

- Sin diseño definitivo: la pantalla puede necesitar ajustes cuando exista el frame.
- "Marcar devolución" no deja elegir el método (pregunta abierta §11.1).
