# Design: retencion-pago-10-min

## Context

El plazo nace en un solo punto: `HOLD_MINUTES` en `functions/src/booking/rules.ts`, usado por `holdDeadline(now)`. `createBookingInDb` (`functions/src/booking/store.ts`) usa ese instante para:

| Colección              | Campo             |
| :--------------------- | :---------------- |
| `appointments/{id}`    | `paymentDeadline` |
| `slots/{id}`           | `heldUntil`       |
| `payments/{orderId}`   | `deadline`        |
| respuesta del callable | `deadline` (ISO)  |

El paso 4 (`PaymentStepPage.tsx`) calcula la cuenta regresiva como `deadline - now`, sin valor fijo. `expireOverdue` solo consulta `status == 'awaiting_payment'` y `paymentReview.ts` rechaza "Ya pagué" fuera de plazo, así que `payment_review` ya está excluida del vencimiento.

## Goals / Non-Goals

**Goals:** plazo único de 10 min en servidor, docs y specs; tests que fijen el valor.

**Non-Goals:** plazo configurable, cambios de UI, cambios en el mecanismo de expiración.

## Decisions

- **D1 — Cambiar solo la constante.** `HOLD_MINUTES = 10`. Todos los campos derivan de `holdDeadline`, así que no hace falta tocar `store.ts`, Zustand ni componentes React. _Alternativa descartada:_ leerlo de `business_config/shop`; agrega lectura y validación sin que nadie lo haya pedido.
- **D2 — Test explícito del plazo.** Agregar en `rules.test.ts` un caso `holdDeadline(now) - now === 10 min` (hoy no existe) para que un cambio accidental rompa el test.
- **D3 — Sin migración.** Las citas en `awaiting_payment` creadas antes del despliegue conservan su `paymentDeadline` de 15 min ya guardado; vencen solas como máximo 15 min después del despliegue.
- **D4 — Alinear deltas pendientes.** Los cambios `pago-qr` y `pago-qr-estatico-bnb` están completos pero sin archivar; se editan sus deltas (5 → 10 y 15 → 10) para que el orden de archivado no importe.

## Risks / Trade-offs

- [Clientes que tardan en abrir la app del banco no alcanzan a pagar] → 10 min sigue siendo holgado para un QR; se puede revisar con datos tras el despliegue.
- [Desfase entre frontend y functions desplegadas] → el frontend no conoce el valor; solo hay que desplegar functions.

## Migration Plan

1. `firebase deploy --only functions` en el proyecto de pruebas (`prueba-435d6`), verificar que el contador parte de 10:00.
2. Desplegar en producción. Rollback: volver `HOLD_MINUTES` a 15 y redesplegar functions.
