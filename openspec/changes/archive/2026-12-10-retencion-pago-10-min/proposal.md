# Proposal: retencion-pago-10-min

Tarjeta Trello: **[reservas] retencion-pago-10-min** — https://trello.com/c/Sv55tN3X

## Why

Hoy el 53 % de las reservas vence sin pago y cada una bloquea el horario 15 minutos, quitándoselo a otros clientes. Además, los documentos se contradicen: `docs/producto.md` (P3, §5.2) y la spec `reservas` dicen 5 minutos y el código usa 15. Se unifica en **10 minutos** para liberar antes los horarios abandonados sin apurar en exceso al cliente que sí paga.

## What Changes

- La retención del horario y el plazo de pago de la cita (`paymentDeadline`, `slots.heldUntil`, `payments.deadline`) pasan de 15 a **10 minutos** (constante `HOLD_MINUTES` en `functions/src/booking/rules.ts`).
- El contador del paso 4 parte de **10:00** (se deriva del plazo que devuelve el servidor; no hay valor fijo en el frontend).
- Al vencer, la cita pasa a `expired` y el horario se libera (sin cambios de mecanismo).
- Se mantiene: si el cliente ya tocó "Ya pagué" (`payment_review`) antes de vencer, la cita NO vence por tiempo.
- Documentación unificada a 10 min: `docs/producto.md` (P3, §5.2 y registro de decisiones con fecha 2026-12-09), spec `reservas`, y comentarios del código que mencionan 5 o 15 min (`createBooking`, `simulateExpiry` en `functions/src/index.ts`, `src/types/index.ts`).
- Se alinean a 10 min los deltas pendientes de archivar de `pago-qr` (reservas) y `pago-qr-estatico-bnb` (pagos), para que su archivado futuro no reintroduzca 5 o 15 min en las specs maestras.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `reservas`: el requisito "Retención del horario y no solapamiento" cambia el plazo de retención de 5 a 10 minutos y aclara que una cita en `payment_review` no vence por tiempo.

## Impact

- **Cloud Functions:** `functions/src/booking/rules.ts` (`HOLD_MINUTES`), comentarios en `functions/src/index.ts`; tests en `functions/src/booking/rules.test.ts`. Requiere `firebase deploy --only functions`.
- **Frontend:** sin cambios de lógica; comentarios de `src/types/index.ts` y datos de prueba de `src/pages/booking/PaymentStepPage.test.tsx`.
- **Firestore:** sin cambios de esquema ni índices. Las citas creadas antes del despliegue conservan su plazo de 15 min ya guardado.
- **Docs/specs:** `docs/producto.md`, `openspec/specs/reservas/spec.md` (vía archivado), deltas de `pago-qr` y `pago-qr-estatico-bnb`.

## Fuera de alcance

- Cambiar el mecanismo de expiración (programador de `expireOverdue`, simulaciones) o la frecuencia con que corre.
- Hacer configurable el plazo desde `business_config/shop`.
- Plazo de verificación del barbero para citas en `payment_review`.
- Cambios visuales del paso 4.
