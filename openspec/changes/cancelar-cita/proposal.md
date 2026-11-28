# Proposal: cancelar-cita

> Tarjeta de Trello: [`[cliente] cancelar-cita`](https://trello.com/c/4ZwQr8SV) · Épica: Cliente · Figma `269-10580`

## Why

En "Mis Citas" el botón "Cancelar cita" está deshabilitado. El cliente necesita cancelar indicando el motivo, saber antes si recupera el adelanto, y el horario debe quedar libre para otros clientes.

## What Changes

- **Cloud Function `cancelAppointment`** (llamable, solo el dueño de la cita):
  - Solo citas `confirmed` que aún no empezaron (hora de Bolivia).
  - Motivo obligatorio de la lista del producto (§6.4 C2): "Llegaré tarde", "Imprevisto personal", "Imprevisto laboral", "Quiero otro servicio".
  - **Más de 2 h antes:** cita `cancelled` con adelanto **pendiente de devolución** (`refund_pending`); el pago pasa a `refund_pending` para devolverlo **a mano** mientras no esté Libélula (decisión del responsable, 2026-11-22).
  - **2 h o menos:** cita `cancelled` con adelanto `forfeited` (se pierde).
  - Guarda `cancellation { reason, hoursBefore, cancelledAt }` y **libera el horario** (borra su slot) en ambos casos.
- **Hoja de cancelación** (bottom sheet) según Figma desde "Cancelar cita" en Mis Citas:
  - Resumen de la cita y la **política** destacada: "Te devolveremos Bs 10" (más de 2 h) o "Perderás tu adelanto de Bs 10" (2 h o menos), calculada con la hora actual.
  - Motivos como opciones de selección única; "Confirmar cancelación" deshabilitado sin motivo.
  - Errores del servidor (ya empezó, ya cancelada) con mensaje claro.
  - Al cancelar: se cierra la hoja, la cita sale de "Próximas" en vivo y se muestra "Cita cancelada" con lo que pasa con el adelanto.

**Ajuste de spec:** `reservas` decía `depositStatus: 'refunded'` al cancelar con más de 2 h, pero `pagos` dice `refund_pending` hasta ejecutar la devolución. Se unifica en **`refund_pending`** (pasará a `refunded` cuando se devuelva, tarjeta de devoluciones).

**Fuera de alcance:** ejecutar la devolución (manual o por Libélula: `[pagos] devoluciones`), servicio gratis (sin `rewards`), pestaña Canceladas (`[cliente] mis-citas-canceladas`), avisar al barbero.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `reservas`: "Cancelación por el cliente" precisa el estado del adelanto, el motivo de la lista, la liberación del bloque y que no se puede cancelar una cita que ya empezó.
- `pagos`: la devolución pendiente se refleja también en la cita.

## Impact

- **Functions:** `functions/src/booking/cancel.ts` (+ tests de la regla pura), exportada en `index.ts`.
- **Código:** `src/components/appointments/CancelAppointmentSheet.tsx`, `UpcomingAppointmentCard.tsx` (botón habilitado), `src/pages/AppointmentsPage.tsx` (aviso), `src/services/bookingService.ts` (`cancelAppointment`), `src/types/index.ts` (`refund_pending`, `cancellation`), tests.
- **Despliegue:** `npm run deploy:backend` (nueva Function; reglas sin cambios).
