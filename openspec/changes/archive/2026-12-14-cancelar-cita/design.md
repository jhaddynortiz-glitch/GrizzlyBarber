# Design: cancelar-cita

## Context

- `pago-qr` dejó Functions con reglas puras (`rules.ts`), hora de Bolivia (`time.ts`), adaptadores (`store.ts`) y el patrón de errores `BookingError` → `HttpsError`.
- Las citas solo las modifica el servidor; el slot es `slots/{barberId}_{fecha}_{HHmm}`.
- `BottomSheet` (Radix Dialog) existe en `src/components/ui`. Figma `269-10580` no disponible por el límite de la API; se sigue la descripción de la tarjeta y el estilo de Mis Citas.
- Motivación y alcance: ver `proposal.md`.

## Decisions

### D1. Regla pura (`functions/src/booking/cancel.ts`)
```ts
CANCEL_REASONS = ['Llegaré tarde', 'Imprevisto personal', 'Imprevisto laboral', 'Quiero otro servicio']
REFUND_HOURS = 2
cancellationOutcome(start: Date, now: Date): { kind: 'refund' | 'forfeit'; hoursBefore: number } | { kind: 'started' }
```
- `hoursBefore = (start − now) / 1 h`, redondeado a 1 decimal; `> 2` → `refund`; `0 < h ≤ 2` → `forfeit`; `≤ 0` → `started`.
- El frontend usa la misma regla (copia con los mismos tests, como en `pago-qr` D2) solo para **mostrar** la política; manda el servidor.

### D2. `cancelAppointment` (onCall)
Entrada `{ appointmentId, reason }`. Transacción: lee cita, pago y slot; valida dueño (`permission-denied`), estado `confirmed` (`failed-precondition`: "Esta cita ya no se puede cancelar"), motivo en la lista (`invalid-argument`), `started` (`failed-precondition`: "La cita ya empezó"). Escribe:
- cita: `status: 'cancelled'`, `depositStatus: 'refund_pending' | 'forfeited'`, `cancellation: { reason, hoursBefore, cancelledAt }`, `updatedAt`;
- pago (`payments/{payment.orderId}`): `status: 'refund_pending' | 'forfeited'`;
- slot: se borra si su `appointmentId` es esta cita.
Devuelve `{ depositStatus, hoursBefore }`. No llama a `provider.refund` (devolución manual hasta Libélula).

### D3. Hoja de cancelación (`CancelAppointmentSheet`)
- `BottomSheet` con título "¿Cancelar tu cita?", resumen (servicio, barbero, fecha y hora).
- Caja de política calculada con `useNow(30 s)`: verde/`success` "Cancelas con más de 2 h: te devolveremos {Bs}" o roja/`error` "Faltan 2 h o menos: perderás tu adelanto de {Bs}".
- Motivos: radios nativos estilizados como chips (selección única), `fieldset` con `legend` "Motivo de la cancelación".
- Botones: "Confirmar cancelación" (`primary`, deshabilitado sin motivo o mientras envía) y "Volver".
- Error del servidor en `role="alert"` dentro de la hoja.

### D4. Después de cancelar
`AppointmentsPage` muestra un aviso `role="status"` arriba: "Cita cancelada. Te devolveremos Bs 10." o "Cita cancelada. El adelanto no se devuelve." La lista se actualiza sola (la cita deja de ser `confirmed`).

### D5. Tipos
`DepositStatus` agrega `refund_pending`; `Appointment.cancellation?: { reason, hoursBefore, cancelledAt }`.

## Risks / Trade-offs

- **Diferencia de reloj del dispositivo** → la política mostrada puede diferir unos segundos de la del servidor cerca del límite de 2 h; el servidor decide y la respuesta dice el resultado real (el aviso usa la respuesta).
- **Devolución manual** → el responsable debe revisar los pagos `refund_pending` en Firestore hasta `[pagos] devoluciones`.

## Migration Plan

`npm run check`; el responsable ejecuta `npm run deploy:backend`.

## Open Questions

Ninguna: devolución manual aprobada; motivos de §6.4 C2.
