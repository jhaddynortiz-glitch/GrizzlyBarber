# Design: cancelar-cita-pendiente

## D1 — `cancelByBarber`

Entrada: `{ appointmentId, reason, depositReturned }`. El `reason` sale de `BARBER_CANCEL_REASONS`.

En una transacción:

1. La cita existe, es del barbero (claim `barberId`) y está `confirmed`. Puede ser antes o después de su hora.
2. Si `depositStatus === 'paid'` y `depositAmount > 0`:
   - Exige `depositReturned: true`.
   - Escribe `depositStatus: 'refunded'` y `refundMethod: 'in_person'`, y en `payments/{orderId}`, `status: 'refunded'`.
3. Si no hubo adelanto (walk-in `waived`), el adelanto no cambia.
4. `cancellation = { reason, hoursBefore (≥ 0), cancelledAt, by: 'barber' }`.
5. Borra el slot si sigue apuntando a la cita.

Devuelve `{ refundedAmount }` y la agenda muestra el aviso "Recuerda devolver Bs X al cliente en físico."

## D2 — UI

- Tarjeta pendiente: botón secundario "Cancelar cita" en rojo, debajo de "Finalizar y cobrar".
- `BarberCancelSheet`: motivos como radios (mismo estilo que la hoja del cliente), bloque de adelanto con casilla y "Confirmar cancelación", deshabilitado hasta tener motivo y, si aplica, la casilla.

## D3 — Etiquetas

| | Cliente | Barbero |
|---|---|---|
| Estado | "Cancelada por la barbería" | "Cancelado" |
| Nota | "cancelada por la barbería" | "cancelada por ti" |
| Adelanto | "Adelanto devuelto por la barbería · Bs X" | igual |
| Walk-in | "Sin adelanto" | "Sin adelanto" |
