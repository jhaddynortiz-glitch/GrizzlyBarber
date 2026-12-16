# Tasks: ventana-reserva-10-dias

## 1. Reglas y constantes (Backend & Servicios Frontend)

- [x] 1.1 Actualizar `BOOKING_DAYS = 10` y el mensaje de validación (`hoy y los ${BOOKING_DAYS - 1} días siguientes`) en `functions/src/booking/rules.ts`.
- [x] 1.2 Actualizar el mensaje de validación (`hoy o los ${BOOKING_DAYS - 1} días siguientes`) en `functions/src/barber/extraDays.ts`.
- [x] 1.3 Actualizar `BOOKING_DAYS = 10` y comentarios JSDoc en `src/services/availabilityService.ts` y `src/hooks/useAvailability.ts`.

## 2. Componentes, textos y documentación (Frontend UI)

- [x] 2.1 Actualizar `src/pages/booking/ScheduleStepPage.tsx` para usar `BOOKING_DAYS` en el aviso sin horarios libres (`en los próximos 10 días`, con o sin cupón para 2 personas).
- [x] 2.2 Actualizar comentarios/documentación del selector de días en `src/components/booking/DayPicker.tsx`, `src/components/agenda/AgendaDayPicker.tsx`, `src/content/legal.ts` y `docs/componentes.md`, verificando el desplazamiento horizontal con 10 días en móvil.

## 3. Tests unitarios y verificación

- [x] 3.1 Actualizar y ampliar `functions/src/booking/rules.test.ts` verificando el borde de la ventana: día 10 (`today + 9`) permitido y día 11 (`today + 10`) rechazado.
- [x] 3.2 Actualizar `functions/src/barber/extraDays.test.ts` verificando día 10 permitido y día 11 rechazado.
- [x] 3.3 Actualizar `src/services/availabilityService.test.ts` verificando que `bookingDays` y `weekAvailability` devuelven 10 días (día 10 incluido, día 11 fuera).
- [x] 3.4 Actualizar los tests de UI que comprobaban 5 días: `src/pages/booking/ScheduleStepPage.test.tsx` (incluyendo mensaje sin cupos y cupones en 10 días), `src/pages/BarberAgendaPage.test.tsx` y `src/pages/BarberProfilePage.test.tsx`.
- [x] 3.5 Ejecutar lint, formato en archivos modificados, `typecheck`, `test` (frontend + functions) y `build`.
