# Design: Servicios de varios bloques (`servicios-de-varios-bloques`)

## 1. Reglas puras de bloques (`functions/src/booking/rules.ts` y `src/services/availabilityService.ts`)
- `MIN_SERVICE_DURATION = 30`, `MAX_SERVICE_DURATION = 360`.
- `blocksForDuration(durationMinutes: number): number`: `Math.max(1, Math.ceil(durationMinutes / 60))`.
- `consecutiveHours(startTime: string, count: number): string[]`: genera `count` horas en punto consecutivas (`"10:00"`, `"11:00"`, …); retorna vacío si alguna supera `23:00` (`>= 24`).
- `consecutiveBlocksProblem(barber, date, startTime, totalBlocks)`: verifica que todos los bloques de `consecutiveHours(startTime, totalBlocks)` estén en `blockStartsOn(barber, date)` y ninguno esté bloqueado por `barber.blockRules`.

## 2. Backend (`functions/src/`)
- `functions/src/catalog/service.ts`: actualizar `MAX_SERVICE_DURATION = 360`.
- `functions/src/catalog/offering.ts`: actualizar validación de `durationMinutes` a `30..360`.
- `functions/src/booking/store.ts`:
  - Calcular `serviceBlocks = blocksForDuration(offering.durationMinutes)` y `totalBlocks = coupon?.type === 'pair' ? serviceBlocks * 2 : serviceBlocks`.
  - Si `totalBlocks > 1`, validar `consecutiveBlocksProblem(barber, request.date, request.startTime, totalBlocks)`.
  - `extraSlots = consecutiveHours(request.startTime, totalBlocks).slice(1)`.
  - `createBooking` ya crea todos los `slotRefs` de `[request.startTime, ...extraSlots]`; `releaseHold`, `cancelAppointment`, `expireAppointment` y `completeAppointment` ya operan sobre `slotTimes(data)`.
- `functions/src/booking/walkIn.ts`:
  - Usar `blocksForDuration(offering.durationMinutes)` para validar `consecutiveBlocksProblem` y ocupar todos los bloques en `slots` + `extraSlots`.

## 3. Frontend (`src/`)
- `src/components/barber-profile/OfferingSheet.tsx`:
  - Botones rápidos `30 min`, `60 min`, `120 min` (`DURATION_PRESETS = [30, 60, 120]`) + campo numérico `TextField` (`inputMode="numeric"`) para cualquier duración entera entre `30` y `360` min, con nota informativa `Ocupa N bloque(s) de 1 h en tu agenda`.
- `src/components/admin/ServiceFormSheet.tsx`:
  - Ampliar `MAX_DURATION = 360`.
- `src/services/availabilityService.ts`:
  - `blocksForDuration(durationMinutes)` y `dayAvailability(barber, date, taken, now, blocksNeeded = 1)` / `weekAvailability(..., blocksNeeded = 1)`:
    - Un bloque `'free'` a hora `h` pasa a `'occupied'` (o no reservable) si `consecutiveHours(h, blocksNeeded)` no está completo dentro de los bloques libres de ese día (`freeSet.has(t)`).
    - Nota: para "Reservar ahora" en el bloque en curso, también exige que los `blocksNeeded - 1` siguientes estén libres.
- `src/hooks/useAvailability.ts` y `src/pages/booking/ScheduleStepPage.tsx`:
  - `useAvailability(barber, ownAppointmentId, blocksNeeded = 1)` pasa `blocksNeeded` a `weekAvailability`.
  - `ScheduleStepPage.tsx` calcula `blocksNeeded` desde `offering.durationMinutes` (y `* 2` si `coupon?.type === 'pair'`).
