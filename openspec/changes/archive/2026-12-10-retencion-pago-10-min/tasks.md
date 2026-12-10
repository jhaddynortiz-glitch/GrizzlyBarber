# Tasks: retencion-pago-10-min

## 1. Servidor (Cloud Functions)

- [x] 1.1 Cambiar `HOLD_MINUTES` a `10` en `functions/src/booking/rules.ts` y actualizar su comentario. Verificar: `grep -n "HOLD_MINUTES =" functions/src/booking/rules.ts` muestra 10.
- [x] 1.2 Agregar test en `functions/src/booking/rules.test.ts`: `holdDeadline(now)` vence exactamente 10 min después de `now`. Verificar: el test pasa con 10 y falla con 15.
- [x] 1.3 Actualizar comentarios de `createBooking` ("retiene el bloque 10 min") y `simulateExpiry` ("sin esperar 10 minutos") en `functions/src/index.ts`. Verificar: `grep -rnE "(5|15) ?min" functions/src` sin menciones del plazo de pago.

## 2. Frontend

- [x] 2.1 Actualizar comentarios de `paymentDeadline` y `heldUntil` en `src/types/index.ts` a 10 min (no tocar la pausa de 15 min del barbero). Verificar: grep.
- [x] 2.2 Usar 10 min en los datos de prueba de `src/pages/booking/PaymentStepPage.test.tsx` y agregar/ajustar un caso que muestre `10:00` con un plazo a 10 min. Verificar: `npm test`.

## 3. Documentación y specs

- [x] 3.1 `docs/producto.md`: P3 y §5.2 a **10 minutos**; agregar al registro de decisiones `2026-12-09 | Retención del horario y plazo de pago: **10 minutos** (antes 5 en docs y 15 en código).` Verificar: grep "5 minutos"/"15 min" sin restos sobre el plazo.
- [x] 3.2 Alinear a 10 min los deltas pendientes: `openspec/changes/pago-qr/specs/reservas/spec.md` (retención y contador) y `openspec/changes/pago-qr-estatico-bnb/` (spec `pagos`, proposal y design). Verificar: `grep -rnE "(5|15) ?minut|15 min" openspec/changes --include=*.md | grep -v archive` sin menciones del plazo.
- [x] 3.3 `npx @fission-ai/openspec validate retencion-pago-10-min` sin errores.

## 4. Calidad

- [x] 4.1 `npm run check` pasa (lint, formato, tipos, tests y build), incluidos los tests de `functions/`.
- [x] 4.2 En el proyecto de pruebas: desplegar functions, reservar y comprobar que el contador parte de 10:00 y que "Simular vencimiento" deja la cita en `expired` y libera el horario.

## Workflow follow-up

- `/opsx-verify retencion-pago-10-min` y mover la tarjeta a 🧪 QA.
- `/opsx-archive retencion-pago-10-min` (actualiza `openspec/specs/reservas/spec.md`).
- Mover la tarjeta a ✅ hecho(Done).
