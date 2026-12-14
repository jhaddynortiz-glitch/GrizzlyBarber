# Proposal: cancelar-cita-pendiente

> Tarjeta de Trello: [`[barbero] cancelar-cita-pendiente`](https://trello.com/c/7fgYxsaj) · Épica: Barbero · Sin diseño en Figma (observación 1 del responsable, 2026-11-27)

## Why

El barbero no puede cancelar una cita pendiente cuando no la va a atender (salud, cierre, el cliente se lo pidió). Hoy solo puede finalizarla o marcar "No se presentó", lo que deja mal el historial y le quita el adelanto al cliente.

## What Changes

- **Botón "Cancelar cita"** en la tarjeta pendiente de la agenda, disponible antes y después de la hora de la cita.
- **Hoja "Cancelar cita":**
  - Motivo de una lista: Imprevisto del barbero, Salud, Cierre de la barbería, El cliente pidió cancelar.
  - Si hubo adelanto pagado: aviso de que el barbero lo **devuelve en físico** (decisión del responsable, 2026-11-28) y una casilla obligatoria "Devolveré el adelanto de Bs X en físico".
- **Cloud Function `cancelByBarber`** (solo el barbero de la cita):
  - Pasa la cita a `cancelled` con `cancellation.by: 'barber'`.
  - Con adelanto pagado: `depositStatus: 'refunded'` y `refundMethod: 'in_person'`, también en `payments/{orderId}`.
  - Libera el slot.
- **Cliente:** en "Canceladas" ve "Cancelada por la barbería", el motivo y "Adelanto devuelto por la barbería · Bs X".
- **Agenda:** la cancelada muestra "cancelada por ti".

**Fuera de alcance:** avisar al cliente por mensaje, reprogramar la cita.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Cancelación por el barbero".

## Impact

- **Functions:** `booking/barberCancel.ts` (+ tests), export `cancelByBarber`.
- **Frontend:**
  - `Cancellation.by`, `agendaService.cancelByBarber`, `BarberCancelSheet`.
  - Botón en `AgendaAppointmentCard`.
  - `cancelledLabels` (`statusLabel`, `depositLabel`, `cancellationNote`).
- **Deploy:** `npm run deploy:backend` y `deploy:hosting`. Las reglas de Firestore no cambian.
