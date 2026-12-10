# Proposal: liberar-horario-al-salir-del-pago

Tarjeta Trello: **[reservas] liberar-horario-al-salir-del-pago** — https://trello.com/c/unUk9MzE · Depende de `retencion-pago-10-min`.

## Why

Si el cliente vuelve un paso atrás o se va a otra sección de la app desde el paso 4, el horario sigue retenido hasta 10 minutos aunque ya no lo vaya a pagar, y nadie más puede reservarlo. Queremos liberarlo en ese momento, avisando antes, pero sin quitárselo cuando sale a la app de su banco a pagar (decisión del responsable, 2026-12-09).

## What Changes

- **Aviso al salir del paso 4:** mientras la cita está en `awaiting_payment`, sin pago informado y con tiempo restante, cualquier navegación interna (paso anterior, "Volver", flecha atrás del navegador, navegación inferior, enlaces) abre un panel: "Si sales de este paso, perderás el horario reservado", con "Quedarme" y "Salir y liberar horario".
- **"Salir y liberar horario":** libera la cita en el servidor y recién entonces navega a la ruta elegida. Al volver al paso 3, el horario aparece libre.
- **Cloud Function `releaseHold`:** solo el dueño, solo en `awaiting_payment` sin pago informado. La cita pasa a `cancelled` con `cancellation.by: 'client'` y `cancellation.released: true`, y se borran sus bloques en `slots`. Idempotente.
- **Sin liberar:** salir a otra app, cambiar de pestaña o bloquear el teléfono no muestra el panel ni libera nada (lo cubre el vencimiento de 10 min). Recargar o cerrar la pestaña muestra el aviso nativo del navegador; el horario vence a los 10 min.
- **Mis Citas › Canceladas:** la cita liberada se muestra como **"Liberada por ti"**, con "Sin cobro" (decisión del responsable, 2026-12-09).
- **Agenda del barbero:** las citas liberadas no aparecen, porque el cliente nunca llegó a pagar.
- `docs/producto.md`: flujo §5.2, `cancellation` en §8 y registro de decisiones.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `reservas`: nuevo requisito "Liberar el horario al salir del pago".
- `citas-cliente`: nuevo requisito "Cita liberada por el cliente" (etiqueta en Canceladas).
- `agenda-barbero`: nuevo requisito "Citas liberadas fuera de la agenda".

## Impact

- **Functions:** `functions/src/booking/release.ts` (+ tests), export `releaseHold` en `functions/src/index.ts`.
- **Frontend:** `PaymentStepPage.tsx` (`useBlocker`, `beforeunload`, panel), componente nuevo `LeavePaymentSheet` sobre `BottomSheet`, `bookingService.releaseHold`, `cancelledLabels.ts`, `agendaService.ts`, tipo `Cancellation.released` en `src/types/index.ts`.
- **Firestore:** campo nuevo `appointments.cancellation.released` (solo lo escribe el servidor). Reglas e índices sin cambios.
- **Deploy:** functions y hosting.

## Fuera de alcance

- Liberar al salir de la app o del navegador, o al cerrar la pestaña (lo cubre el vencimiento).
- Liberar una cita cuya creación aún no terminó ("Reservando tu horario…").
- Cambios en el flujo de pago, en el vencimiento o en el paso 3.
