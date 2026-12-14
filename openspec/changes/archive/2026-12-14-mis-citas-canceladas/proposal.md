# Proposal: mis-citas-canceladas

> Tarjeta de Trello: [`[cliente] mis-citas-canceladas`](https://trello.com/c/TLR8eQag) · Épica: Cliente · Figma `269-10470`

## Why

La pestaña "Canceladas" de Mis Citas dice "disponible pronto". Ahora que el cliente puede cancelar (y las citas no pagadas expiran), necesita ver qué pasó con cada una y, sobre todo, con su adelanto.

## What Changes

- **Pestaña Canceladas** (`/citas?tab=canceladas`), en vivo, de la más reciente a la más antigua:
  - Citas `cancelled`, `expired` y `no_show` del cliente.
  - Cada una: servicio, barbero, fecha y hora, código (si llegó a confirmarse) y una etiqueta de estado: **Cancelada**, **Tiempo agotado** (no se pagó a tiempo) o **No asistió**.
  - **Motivo y anticipación** de las canceladas ("Imprevisto laboral · cancelada con 72 h de anticipación").
  - **Estado del adelanto:** "Devolución en proceso · Bs 10", "Adelanto devuelto · Bs 10", "Adelanto perdido · Bs 10" o "Sin cobro" (tiempo agotado sin pago).
  - Estado vacío "No tienes citas canceladas" con "Reservar".
- **Lectura:** citas del cliente sin límite de fecha (las 50 más recientes), con el índice existente `clientId ASC, date DESC`.

**Adaptaciones respecto al Figma:** se agrega "Tiempo agotado" (citas no pagadas en 5 min, `pago-qr`) y "Devolución en proceso" (`refund_pending`, `cancelar-cita`).

**Fuera de alcance:** volver a reservar desde una cita cancelada, ejecutar devoluciones, pestaña Completadas.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `citas-cliente`: el escenario "Canceladas" precisa orden, etiquetas por estado y los textos del adelanto.

## Impact

- **Código:** `src/services/appointmentService.ts` (`cancelledFrom`, `watchClientAppointments`), `src/components/appointments/CancelledAppointmentCard.tsx`, `src/pages/AppointmentsPage.tsx`, tests.
- **Firestore:** sin cambios.
