# Design: registrar-walk-in

## Context

Functions con hora de Bolivia (`time.ts`), reglas de reserva (`rules.ts`), `slots` con id determinista y `isSlotTaken`. Agenda en vivo con bloques `free | holding | booked | blocked`. `completeAppointment` suma sellos si la cita tiene `clientId` con perfil. Sin diseño en Figma: se sigue el estilo de las hojas del cobro y la cancelación. Motivación: ver `proposal.md`.

## Decisions

### D1. Reglas puras (`walkIn.ts`)
`parseWalkIn(data)` → `{ date, startTime, serviceId, clientName (3–60), phone (8 dígitos 6/7 → +591) }`.
`validateWalkIn(req, barber, now)`: `date == hoy (La Paz)`, `startTime` en `blockStarts(shift)`, `inicio + 60 min > now` (el bloque no terminó), día laborable y no en `blockedDates`, oferta activa del servicio.

### D2. `registerWalkIn` (onCall, barbero)
1. Lee barbero y servicio; valida (D1).
2. Busca `users where phone == +591…` (limit 1) → `clientId` o `null`; si hay, `firstVisit` = sin citas completadas.
3. Transacción: lee `slots/{id}`; si existe y `isSlotTaken` (sin liberar nada) → `already-exists`. Crea `appointments/{nuevo}` (`confirmed`, `source: 'walk_in'`, `depositStatus: 'waived'`, `depositAmount: 0`, `price`/`durationMinutes` de la oferta, `code` `#GB-…`, `clientId`, `clientName`, `clientPhone`, `firstVisit`, `confirmedAt`) y `slots/{id}` `{ status: 'walk_in', heldUntil: null, appointmentId }`.
4. Devuelve `{ appointmentId, linked: boolean }`.

### D3. Agenda
- En la pestaña Todos, los bloques `free` del día **de hoy** cuyo fin es posterior a ahora muestran "Libre" + botón **"Registrar walk-in"**.
- `WalkInSheet`: `TextField` nombre, `PhoneField` celular, radios de servicio ("Fade Signature · 70 Bs · 45 min"), "Registrar walk-in". Errores del servidor en `role="alert"`. Al registrar: aviso "Walk-in registrado" + "(cliente de la app: suma un corte al cobrar)" si `linked`.
- `AgendaAppointmentCard`: con `source == 'walk_in'` muestra la etiqueta "Walk-in" y "Sin adelanto · Saldo Bs N".

## Risks / Trade-offs

- Un celular compartido podría asociar la cita a otra persona → el riesgo es solo un sello de más; aceptable.
- Walk-in en el bloque en curso: se permite porque el cliente ya está en la silla.

## Migration Plan

`npm run check`; el responsable ejecuta `npm run deploy:backend`.

## Open Questions

Ninguna.
