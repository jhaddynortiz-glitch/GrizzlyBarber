# Tasks: mi-horario-semanal

## 1. Backend (Cloud Functions)
- [x] 1.1 Crear `functions/src/barber/weeklySchedule.ts` con `parseWeeklySchedule` y `setWeeklySchedule` (validación `6 <= start < end <= 23`, actualiza `schedule` y sincroniza `workDays`).
- [x] 1.2 Exportar `setWeeklySchedule` en `functions/src/index.ts` usando `requireBarberOrAdmin` y `auditIfAdmin`.
- [x] 1.3 Actualizar `assignBarber` en `functions/src/admin/barbers.ts` para inicializar `schedule` y `workDays` desde `business_config/shop.schedule` (con respaldo estándar si no existe).

## 2. Frontend — Servicio y UI
- [x] 2.1 Agregar `saveWeeklySchedule(schedule, barberId?)` y el helper puro `weeklyScheduleConflicts(...)` en `src/services/barberProfileService.ts`.
- [x] 2.2 Crear `src/components/barber-profile/WeeklyScheduleSheet.tsx` según Figma `253:7204` (Lun–Dom, switch por día, `Descansa`, `Desde / Hasta`, aviso de conflictos y `Guardar horario semanal`).
- [x] 2.3 Agregar botón `Mi horario semanal` debajo de `Bloqueos recurrentes` en `HourBlockActions.tsx` y conectarlo en `BarberProfilePage.tsx` y `AdminBarberServicesTab.tsx`.

## 3. Tests y Verificación
- [x] 3.1 Tests backend (`functions/src/barber/weeklySchedule.test.ts` y `functions/src/admin/barbers.test.ts`): validación `setWeeklySchedule`, guardado de `schedule` + `workDays`, y `assignBarber` heredando `shop.schedule`.
- [x] 3.2 Tests frontend (`BarberProfilePage.test.tsx`, `AdminBarberDetailPage.test.tsx`): abrir `Mi horario semanal`, marcar días en descanso, cambiar horas, aviso con citas activas y guardar como barbero y como admin.
- [x] 3.3 Ejecutar `npm run check` y verificar que todo pase sin errores.
