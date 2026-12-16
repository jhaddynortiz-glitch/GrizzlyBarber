# Tasks: bloquear-horarios-otros-dias

## 1. Backend: validación y Cloud Function (Functions)

- [x] 1.1 Agregar `parseHourBlock`, `validateHourBlock` y `toggleHourBlock` en `functions/src/barber/blockRules.ts` (validación de ventana `BOOKING_DAYS` en hora de Bolivia, horario del barbero, y rechazo con motivo si hay cita activa o retención vigente).
- [x] 1.2 Exportar la Cloud Function `toggleHourBlock` (con `requireBarber`) en `functions/src/index.ts`.

## 2. Frontend: servicio y UI de Agenda y Perfil

- [x] 2.1 Actualizar `blockHour` y `unblockHour` en `src/services/barberProfileService.ts` para invocar la Cloud Function `toggleHourBlock` y propagar el mensaje de error del servidor.
- [x] 2.2 Actualizar `src/pages/BarberAgendaPage.tsx` para permitir bloquear horarios libres y desbloquear horarios bloqueados puntualmente en hoy o cualquier día futuro dentro de la ventana, mostrando aviso o error.
- [x] 2.3 Actualizar `src/pages/BarberProfilePage.tsx` para mostrar el motivo explícito cuando se selecciona una hora con cita activa o retenida para pago.

## 3. Tests unitarios y verificación

- [x] 3.1 Agregar tests en `functions/src/barber/blockRules.test.ts` cubriendo `parseHourBlock`, `validateHourBlock` y `toggleHourBlock`: hoy, día futuro dentro de la ventana (día 10), fecha pasada, fuera de ventana (día 11), horario con cita activa, horario retenido vigente y desbloqueo.
- [x] 3.2 Actualizar/agregar tests en `src/pages/BarberAgendaPage.test.tsx` (bloquear y desbloquear en un día futuro desde la agenda, mostrar error del servidor) y `src/pages/BarberProfilePage.test.tsx` (motivo visible al seleccionar hora con cita o retenida).
- [x] 3.3 Ejecutar Prettier en los archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
