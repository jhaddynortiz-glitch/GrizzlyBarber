## 1. Servidor

- [x] 1.1 `functions/src/admin/bookings.ts` (D1): funciones puras y `listAdminBookings`. Tests: rol, exclusión de `awaiting_payment`/`expired`/liberadas, incidencias, cada filtro, búsqueda (código con y sin `#GB-`, tildes, barbero), orden, paginación y conteos.
- [x] 1.2 `functions/src/booking/refund.ts` (D2). Tests: `refund_pending` → `refunded` con orden y `adminLog`, idempotencia sin segundo registro, `failed-precondition` en otros estados, `not-found`.
- [x] 1.3 Registrar `getAdminBookings` y `markRefundDone` con `requireAdmin` en `functions/src/index.ts`.

## 2. Frontend

- [x] 2.1 Leer los frames `40-7060` y `37-7392` en Figma para armar la versión provisional.
- [x] 2.2 `adminBookingsService` y `asAdmin` opcional en `agendaService.reviewPayment` (D3, D5).
- [x] 2.3 `AdminBookingsPage`, `BookingCard` y `RefundConfirmSheet` (D3) + tests: filtros y URL, búsqueda, tarjeta (comprobante, cancelación, cupón), "Ver más", aprobar/rechazar como admin, marcar devolución con confirmación, vacío, carga y error.
- [x] 2.4 Ruta `/admin/reservas` y quitarla de `CARD_BY_SECTION`.
- [x] 2.5 `PendingActionsCard` en Resumen · Caja (D4) + tests.

## 3. Cierre

- [x] 3.1 `docs/producto.md` §4.4 (Reservas implementada) y `docs/componentes.md`; `npm run check`.
- [x] 3.2 Desplegar en dev (`deploy:backend` y `deploy:hosting`) y probar con datos reales. Sin datos que cargar en prod. (Desplegado y probado el 2026-12-21; solo `getAdminBookings` y `markRefundDone`, para no borrar funciones del otro colaborador en dev.)
