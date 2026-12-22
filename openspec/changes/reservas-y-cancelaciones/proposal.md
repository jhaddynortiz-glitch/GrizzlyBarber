# Proposal: reservas-y-cancelaciones

Tarjeta Trello: **[admin] reservas-y-cancelaciones** (https://trello.com/c/MF0DxJTs).

## Why

La pestaña **Reservas** del panel (`/admin/reservas`) todavía muestra "Pantalla en construcción". El dueño necesita ver las reservas de todos los barberos y resolver las incidencias: pagos con QR que nadie verificó y adelantos que hay que devolver (el cliente canceló con más de 2 h y la cita quedó en "Devolución en proceso" sin que nadie registre la devolución).

## What Changes

- Pantalla **Reservas** en `/admin/reservas` (versión provisional, decisión del 2026-12-15): título, buscador, filtros en chips **Incidencias · Todas · Canceladas · No-show** y tarjetas de cita, con piezas del Figma nuevo (lista de Usuarios `40-7060` y tarjeta de cita de la Agenda `37-7392`).
- Buscador por código `#GB-`, cliente o barbero (sin tildes ni mayúsculas). Lista paginada ("Ver más").
- Tarjeta por cita: código, día y hora, servicio, precio, adelanto y su estado, cupón, cliente, barbero, estado y, si aplica, el comprobante BNB y el motivo de cancelación.
- **Aprobar / Rechazar QR** en las citas "Por verificar", reutilizando `reviewPayment` (ya autoriza al admin y registra en `adminLog`).
- **Marcar devolución como hecha**: nueva Cloud Function `markRefundDone` (solo admin) que pasa `depositStatus` de `refund_pending` a `refunded`, marca la orden de pago como devuelta y lo registra en `adminLog`. Es idempotente. El cliente ya ve "Adelanto devuelto" en Mis citas.
- Nueva Cloud Function `getAdminBookings` (solo admin, solo lectura): lista filtrada, buscada y paginada, más los conteos de incidencias.
- Bloque **Acciones pendientes** en Resumen · Caja: QR por verificar y devoluciones pendientes, con enlace a Reservas → Incidencias.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `admin`: nuevos requisitos "Reservas del panel" y "Devoluciones registradas por el admin"; "Resumen · Caja del panel" suma el bloque Acciones pendientes.

## Impact

- Functions: `functions/src/admin/bookings.ts` (nuevo), `functions/src/booking/refund.ts` (nuevo), `functions/src/index.ts`.
- Frontend: `AdminBookingsPage`, componentes en `src/components/admin/bookings/`, `adminBookingsService`, ruta `/admin/reservas`, Resumen · Caja.
- Sin cambios en reglas ni en el modelo (se usan `depositStatus: 'refunded'` y `adminLog` existentes). Despliegue: Functions y hosting. Sin datos que cargar en prod.

## Fuera de alcance

- **Cómo** se devuelve el dinero (transferencia, QR o en físico): sigue siendo la pregunta abierta §11.1; el admin solo registra que se hizo.
- Reprogramar, reasignar o cancelar citas desde esta pantalla.
- El diseño definitivo de la pantalla (se ajusta cuando exista el frame).
