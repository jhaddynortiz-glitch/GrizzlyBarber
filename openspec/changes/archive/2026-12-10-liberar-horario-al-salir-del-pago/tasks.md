# Tasks: liberar-horario-al-salir-del-pago

## 1. Servidor (Cloud Functions)

- [x] 1.1 Crear `functions/src/booking/release.ts` con la función pura `releaseDecision(data, uid)` y `releaseHold(db, uid, appointmentId, now)` según design D1 (transacción, `cancellation` con `by: 'client'` y `released: true`, `payments` a `expired`, `releaseSlots`). Verificar: `npm --prefix functions run build`.
- [x] 1.2 Tests en `functions/src/booking/release.test.ts`: dueño (forbidden), estados (`payment_review`, `expired`, `confirmed` → precondition), con `paymentReport` → precondition, `awaiting_payment` → libera, ya liberada → idempotente. Verificar: `npm --prefix functions test`.
- [x] 1.3 Exportar el callable `releaseHold` en `functions/src/index.ts` (`requireClient`, `appointmentIdOf`, `toHttps`). Verificar: build de functions.

## 2. Frontend: datos

- [x] 2.1 Agregar `released?: boolean` a `Cancellation` en `src/types/index.ts` y leerlo en `toAppointment` (`bookingService.ts`). Verificar: `npm run typecheck` y test de `toAppointment`.
- [x] 2.2 Agregar `releaseHold(appointmentId)` en `src/services/bookingService.ts`; un `failed-precondition` se trata como éxito (D4). Verificar: test unitario del servicio.

## 3. Frontend: paso 4

- [x] 3.1 Crear `src/components/booking/LeavePaymentSheet.tsx` sobre `BottomSheet` (D3). Verificar: test de render y acciones.
- [x] 3.2 En `PaymentStepPage.tsx`: `useBlocker` antes de los efectos que navegan, `beforeunload` mientras `holding`, panel, liberación y limpieza al desmontar (D2, D4). Verificar: tests de 3.3.
- [x] 3.3 Tests en `PaymentStepPage.test.tsx`: cambiar de ruta muestra el panel; "Quedarme" sigue en el paso 4; "Salir y liberar horario" llama a `releaseHold` y navega a la ruta elegida; error al liberar mantiene el paso con mensaje; con `payment_review`, `expired` o plazo vencido no se muestra el panel; `beforeunload` solo con horario retenido; `visibilitychange` no libera. Verificar: `npm test`.

## 4. Mis Citas y agenda

- [x] 4.1 `cancelledLabels.ts`: "Liberada por ti" y nota "liberaste el horario antes de pagar" para citas liberadas (D5), con tests en `cancelledLabels.test.ts`. Verificar: `npm test`.
- [x] 4.2 `agendaService.ts`: excluir citas liberadas de "Canceladas" y de los contadores, con test en `agendaService.test.ts`. Verificar: `npm test`.

## 5. Documentación

- [x] 5.1 `docs/producto.md`: paso en §5.2 (aviso y liberación al salir del paso 4; no al salir de la app), `cancellation { reason, hoursBefore, by, released }` en §8 y dos filas en el registro de decisiones (2026-12-09: liberar al salir dentro de la app; cita liberada = `cancelled` "Liberada por ti"). Verificar: lectura del diff.
- [x] 5.2 `npx @fission-ai/openspec validate liberar-horario-al-salir-del-pago` sin errores.

## 6. Calidad

- [x] 6.1 `npm run check` pasa.
- [x] 6.2 En el proyecto de pruebas (functions y hosting desplegados o Vite local contra functions desplegadas): volver al paso 3, tocar Inicio y usar la flecha atrás muestran el panel; "Salir y liberar horario" deja el horario libre en el paso 3 y la cita en Canceladas como "Liberada por ti"; ir a la app del banco y volver mantiene el contador.

## Workflow follow-up

- `/opsx-verify liberar-horario-al-salir-del-pago` y mover la tarjeta a 🧪 QA.
- `/opsx-archive liberar-horario-al-salir-del-pago`.
- Mover la tarjeta a ✅ hecho(Done).
