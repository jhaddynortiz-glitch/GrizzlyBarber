# Tasks: horario-especial-y-ux-disponibilidad-dias

## 1. Backend (Cloud Functions)
- [x] 1.1 Actualizar `functions/src/barber/extraDays.ts` (`applyExtraDay` y `setExtraDay`) para permitir `extraDays[date]` en días laborables dentro de `shop.bookingDays`, quitar `date` de `blockedDates` al guardar horario especial y limpiar fechas pasadas.
- [x] 1.2 Unificar el marcado de día inactivo vía Cloud Function para barbero y admin (`setBarberDayInactive` / `resolveBarberActor`): limpiar fechas pasadas de `blockedDates`, eliminar `extraDays[date]` al marcar inactivo y registrar `adminLog` cuando actúe un admin.
- [x] 1.3 Incluir todas las citas activas (`confirmed`, `awaiting_payment`, `payment_review`) y retenciones activas en `slots` al consultar conflictos por día o recorte de horario.

## 2. Frontend — Servicios y Ventana Dinámica
- [x] 2.1 Actualizar `src/services/schedule.ts` (`scheduleLabel`) para usar `laPazDateKey(now)` en lugar de la zona local del navegador.
- [x] 2.2 Actualizar `src/services/barberProfileService.ts`: calcular `extra = barber.extraDays?.[date] ?? null` en cualquier día, contar citas activas (`confirmed`, `awaiting_payment`, `payment_review`) y retenciones vigentes en `slots`, y reemplazar `updateDoc` en `setDayInactive` por la Cloud Function.
- [x] 2.3 Pasar `shop.bookingDays` dinámico en `BarberProfilePage.tsx`, `AdminBarberServicesTab.tsx` y `agendaService.ts` (`agendaDefaultDays` / `BarberAgendaPage.tsx`).

## 3. Frontend — UI Unificada (`Mi perfil` y `AdminBarberServicesTab`)
- [x] 3.1 Actualizar `src/components/barber-profile/ExtraDayPanel.tsx` para implementar el switch único `Trabajar este día`, resumen del estado (`Descansas este día` / `Horario habitual` / `Horario especial solo este día`), acordeón `Cambiar horario` (`Desde` / `Hasta`, `Cancelar`, `Guardar horario`, `Volver a horario habitual`) y aviso de confirmación al apagar o recortar con citas/retenciones activas.
- [x] 3.2 Actualizar `src/pages/BarberProfilePage.tsx` para usar el panel unificado y separar el botón fijo `Bloqueos recurrentes` de la barra contextual `Bloquear HH:mm solo este día` / `Desbloquear HH:mm` + `Soltar`.
- [x] 3.3 Actualizar `src/components/admin/barbers/AdminBarberServicesTab.tsx` para usar exactamente el mismo panel unificado, barra contextual y mensajes que `BarberProfilePage.tsx`.

## 4. Tests y Verificación
- [x] 4.1 Tests backend (`functions/src/barber/extraDays.test.ts` y `functions/src/admin/barbers.test.ts`): ampliar y reducir horario en día laboral, recortar con citas (`confirmed`, `awaiting_payment`, `payment_review`) y retenciones, volver al horario habitual, apagar día con horario especial (limpia `extraDays` y fechas pasadas), ventana de 5 y 14 días, ejecutado como barbero y como admin.
- [x] 4.2 Tests frontend (`BarberProfilePage.test.tsx`, `AdminBarberDetailPage.test.tsx`, `barberProfileService.test.ts`, `schedule.test.ts`): flujo completo del switch `Trabajar este día`, acordeón `Cambiar horario`, avisos de recorte con citas/retenciones, barra contextual `Bloquear HH:mm solo este día` + `Soltar`, botón fijo `Bloqueos recurrentes` y ventana dinámica de 5 y 14 días.
- [x] 4.3 Ejecutar `npm run check` (lint, format, typecheck, tests y build) y verificar que todo pase sin errores.
