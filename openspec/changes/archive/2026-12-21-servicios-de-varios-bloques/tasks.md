# Tasks: Servicios de varios bloques (`servicios-de-varios-bloques`)

## 1. Catálogo y formularios de duración (30–360 min)
- [x] Ampliar `MAX_SERVICE_DURATION` a `360` en `functions/src/catalog/service.ts` y `functions/src/catalog/offering.ts`.
- [x] Actualizar `src/components/barber-profile/OfferingSheet.tsx` con atajos `30`, `60`, `120` min, entrada numérica variable (`30–360` min) e indicador de bloques de 1 h.
- [x] Ampliar `MAX_DURATION` a `360` en `src/components/admin/ServiceFormSheet.tsx`.

## 2. Reglas de bloques consecutivos y backend
- [x] Agregar `blocksForDuration`, `consecutiveHours` y `consecutiveBlocksProblem` en `functions/src/booking/rules.ts`.
- [x] Actualizar `functions/src/booking/store.ts` y `functions/src/booking/walkIn.ts` para reservar, validar y guardar `extraSlots` según `blocksForDuration(offering.durationMinutes)` (y `pair`).

## 3. Disponibilidad y Paso 3 de reserva
- [x] Actualizar `src/services/availabilityService.ts`, `src/hooks/useAvailability.ts` y `src/pages/booking/ScheduleStepPage.tsx` para exigir `blocksNeeded` bloques consecutivos libres.

## 4. Pruebas y verificación
- [x] Agregar tests unitarios en `functions/src/booking/rules.test.ts`, `functions/src/catalog/` y `src/services/availabilityService.test.ts` / `ScheduleStepPage.test.tsx` / `BarberProfilePage.test.tsx`.
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate servicios-de-varios-bloques` y `npm.cmd run check` hasta pasar sin errores.
