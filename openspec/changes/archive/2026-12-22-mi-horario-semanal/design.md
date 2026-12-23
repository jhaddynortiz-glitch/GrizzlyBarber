# Design: mi-horario-semanal

## D1 — Backend `setWeeklySchedule` (`functions/src/barber/weeklySchedule.ts`)
- Entrada: `{ schedule: Record<'0'|'1'|'2'|'3'|'4'|'5'|'6', WorkHours | null>, barberId?: string }`
- Validación Zod / parser: cada clave `'0'..'6'` es `null` o `{ start, end }` entero con `6 <= start < end <= 23`.
- En `functions/src/index.ts`: usa `requireBarberOrAdmin(request, request.data)` y `auditIfAdmin(actor.adminId, 'set-barber-weekly-schedule', ...)`.
- Al guardar:
  - Actualiza `schedule` en `barbers/{barberId}` y sincroniza `workDays` con los números `[0..6]` que tengan horario no nulo.
  - Consulta citas activas futuras (`date >= today`, `status in ['confirmed', 'awaiting_payment', 'payment_review']`) para reportar `{ appointments }` si el UI necesita verificar antes (o un helper puro en el cliente `weeklyScheduleConflicts` sobre las citas/retenciones ya cargadas en la ventana de reservas, evitando una lectura extra antes de guardar!).

## D2 — `assignBarber` con `schedule` de `business_config/shop`
- En `functions/src/admin/barbers.ts` (`assignBarber`), dentro de la transacción se lee `db.doc('business_config/shop')`:
  - Toma `shopSnap.get('schedule')` si es un objeto válido, o respaldo `DEFAULT_SHOP_SCHEDULE` (Lun–Sáb `09:00–21:00`, Dom `null`).
  - Guarda `schedule: initialSchedule` y `workDays` derivado de las claves activas de `initialSchedule`.

## D3 — UI `WeeklyScheduleSheet` y botón debajo de `Bloqueos recurrentes`
- `HourBlockActions.tsx`: recibe prop opcional `onOpenWeekly?: () => void`; cuando está presente, renderiza el botón secundario **`Mi horario semanal`** justo debajo de **`Bloqueos recurrentes`**.
- `WeeklyScheduleSheet.tsx`:
  - Orden visual: Lunes (`'1'`) a Domingo (`'0'`), igual que Figma `253:7204`.
  - Cada fila: `Toggle` (switch compacto) + etiqueta del día (`Lun`..`Dom`) + si está apagado `"Descansa"`, si está encendido selectores `Desde` / `Hasta` (`06:00`..`23:00`).
  - Antes de guardar, compara las citas/retenciones activas cargadas en la ventana contra el nuevo `schedule`; si alguna queda fuera, muestra aviso inline con botón **`Guardar igual`** / **`Volver`**.
  - Compartido por `BarberProfilePage.tsx` y `AdminBarberServicesTab.tsx` (pasando `barberId` cuando es admin).
