# Design: liberar-horario-al-salir-del-pago

## Context

- El router es `createBrowserRouter` (`src/app/router.tsx`), así que `useBlocker` está disponible. "Volver" del header usa `navigate(-1)` (POP), que `useBlocker` también intercepta.
- `PaymentStepPage` escucha la cita en vivo y navega sola a `/reservar/confirmado` cuando pasa a `payment_review` o `confirmed`, y a `/reservar/horario` si el bloque estaba ocupado o tras vencer ("Elegir otro horario").
- En el servidor, `releaseSlots` (`store.ts`) borra los `slots` que siguen siendo de la cita. `cancel.ts` y `barberCancel.ts` son el precedente de cancelaciones con `cancellation { reason, hoursBefore, cancelledAt, by }`.
- La agenda (`agendaService.ts`) incluye en "Canceladas" todas las citas `cancelled`. Mis Citas (`cancelledLabels.ts`) etiqueta según `status` y `cancellation.by`.

## Goals / Non-Goals

**Goals:** bloquear la navegación interna solo mientras haya un horario retenido; liberar en el servidor antes de navegar; mostrar bien la cita liberada al cliente y ocultarla al barbero.

**Non-Goals:** detectar la salida de la app (`visibilitychange`/`pagehide`) para liberar; `sendBeacon` al cerrar la pestaña.

## Decisions

### D1 — Cloud Function `releaseHold` (`functions/src/booking/release.ts`)

Callable con `{ appointmentId }`, `requireClient`. Transacción:

| Estado de la cita                                  | Resultado                                |
| :------------------------------------------------- | :--------------------------------------- |
| No existe                                          | `not-found`                              |
| `clientId !== uid`                                 | `forbidden`                              |
| `cancelled` con `cancellation.released`            | `{ released: false }` (idempotente)      |
| `awaiting_payment` sin `paymentReport`             | libera → `{ released: true }`            |
| Cualquier otro (`payment_review`, `expired`, …)    | `precondition`                           |

Al liberar escribe en la cita:

```ts
status: 'cancelled',
cancellation: { reason: 'Salió del pago', hoursBefore, cancelledAt: serverTimestamp, by: 'client', released: true },
updatedAt: serverTimestamp,
```

`depositStatus` queda en `pending` (no hubo cobro). `payments/{orderId}.status = 'expired'` si hay orden, igual que el vencimiento: si llega una notificación tardía, `confirmationOutcome` ya responde `late`. Bloques: `readSlots` + `releaseSlots`. La decisión se extrae en una función pura `releaseDecision(data, uid)` para testearla sin Firestore.

_Alternativa descartada:_ reutilizar `expired` (lo que hace `createBooking` con la reserva anterior). El responsable pidió `cancelled` con "Liberada por ti".

### D2 — Bloqueo de navegación en `PaymentStepPage`

```ts
const holding = appointment?.status === 'awaiting_payment' && !appointment.paymentReport && !expired;
const blocker = useBlocker(({ currentLocation, nextLocation }) =>
  holding && currentLocation.pathname !== nextLocation.pathname);
```

- `useBlocker` se llama **antes** de los efectos que navegan solos. Así, cuando la cita pasa a `payment_review`, el bloqueador ya ve `holding = false` y la navegación a `/reservar/confirmado` no se bloquea. Las navegaciones propias (bloque ocupado, "Elegir otro horario" tras vencer) ocurren sin horario retenido.
- `beforeunload` con `preventDefault()` solo mientras `holding`. No se escucha `visibilitychange`: salir a la app del banco no hace nada.

### D3 — Panel `LeavePaymentSheet` (`src/components/booking/`)

Sobre `BottomSheet` (`open = blocker.state === 'blocked'`). Título "¿Salir del pago?", texto "Si sales de este paso, perderás el horario reservado." Botones `Button` existentes: "Quedarme" (primario, → `blocker.reset()`: es la acción segura y la que conviene destacar) y "Salir y liberar horario" (`secondary`, con spinner mientras libera). Cerrar el panel (X, Escape, toque fuera) equivale a "Quedarme". Error de red: mensaje `text-error` dentro del panel y el botón sirve para reintentar. Solo tokens de Tailwind existentes, mobile-first.

### D4 — Orden al liberar

1. `await releaseHold(id)`. Un `precondition` (la cita cambió mientras tanto) no es un error: se sigue igual.
2. Se marca `released.current = true` y se llama `blocker.proceed()`.
3. La selección (`setAppointment(null)` + `clearSlot()`) se limpia en el cleanup de desmontaje si `released.current`. Si se limpiara antes, el `<Navigate to="/reservar/horario">` de la página se dispararía y competiría con la ruta elegida.

### D5 — Presentación

- `Cancellation.released?: boolean` en `src/types/index.ts` y `toAppointment` lo lee.
- `cancelledLabels.ts`: `statusLabel` → "Liberada por ti" si `cancellation.released`; `depositLabel` ya da "Sin cobro" con `depositStatus: 'pending'`; `cancellationNote` → "liberaste el horario antes de pagar" en vez de la anticipación.
- `agendaService.ts`: excluir de `cancelled` (lista y contadores) las citas con `cancellation.released`.

## Risks / Trade-offs

- [El cliente sale mientras la cita se está creando] → no hay id que liberar; el horario vence a los 10 min. Queda fuera de alcance.
- [Cerrar la pestaña no libera] → aceptado por la tarjeta; lo cubre el vencimiento.
- [El navegador ignora el texto de `beforeunload`] → es lo esperado; solo se muestra el aviso nativo.
- [Los cambios sin archivar `mis-citas-canceladas` y `agenda-tabs-formato` modifican los mismos requisitos] → aquí solo se **agregan** requisitos, así que el orden de archivado no los pisa.

## Migration Plan

Desplegar functions antes que hosting (el frontend llama a `releaseHold`). Rollback: redesplegar el hosting anterior; la function puede quedar sin uso.
