# Tasks: reservar-hora-en-curso

## 1. Utilidades de hora de Bolivia y reglas (Backend & Frontend)

- [x] 1.1 Crear `src/lib/boliviaTime.ts` con `laPazDateKey` y `laPazInstant` en UTC−4 (`OFFSET_MS = -4 * 60 * 60_000`).
- [x] 1.2 Actualizar `src/services/availabilityService.ts`:
  - Exportar `CURRENT_BLOCK_CUTOFF_MINUTES = 15`.
  - Usar `laPazDateKey` en `bookingDays` y `laPazInstant` en `dayAvailability` para evaluar bloques pasados y el bloque en curso (`current`) hasta `mm:14:59` en hora de Bolivia.
- [x] 1.3 Actualizar `functions/src/booking/rules.ts`:
  - Exportar `CURRENT_BLOCK_CUTOFF_MINUTES = 15`.
  - Aplicar el corte de 15 minutos en `validateBooking` y devolver un mensaje claro cuando ya pasó el plazo de 15 minutos.

## 2. Tests unitarios y verificación

- [x] 2.1 Agregar/actualizar tests en `functions/src/booking/rules.test.ts` probando los bordes exactos en hora de Bolivia: `12:14:59` permitido y `12:15:00` rechazado.
- [x] 2.2 Agregar/actualizar tests en `src/services/availabilityService.test.ts` probando los bordes `12:14:59` (`current` disponible) y `12:15:00` (`current: null` y bloque `past`) en hora de Bolivia (UTC−4) independientemente de la zona local.
- [x] 2.3 Actualizar `src/pages/booking/ScheduleStepPage.test.tsx` para verificar "Reservar ahora" antes de `mm:15:00` y su ocultamiento a partir de `mm:15:00`.
- [x] 2.4 Ejecutar Prettier en los archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
