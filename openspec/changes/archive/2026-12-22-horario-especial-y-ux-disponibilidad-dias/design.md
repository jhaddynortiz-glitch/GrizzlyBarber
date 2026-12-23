# Design: horario-especial-y-ux-disponibilidad-dias

## D1 — Modelo único por fecha (`blockedDates` vs `extraDays`)
Para cualquier fecha `YYYY-MM-DD` dentro de la ventana de reservas (`shop.bookingDays`):
- **Apagado (`Trabajar este día` = `false`):**
  - En día laboral: `date` se agrega a `blockedDates` y se elimina `extraDays[date]` si existía.
  - En día de descanso semanal: se elimina `extraDays[date]` (y se asegura que `date` no quede en `blockedDates`).
- **Encendido (`Trabajar este día` = `true`):**
  - Si se activa un día laboral que estaba en `blockedDates`, se remueve `date` de `blockedDates`.
  - Si se guarda un horario especial `hours` (`setExtraDay(date, hours)`), se guarda `extraDays[date] = hours` (tanto en días de descanso como en días laborables) y se remueve `date` de `blockedDates`.
  - Si se pulsa **"Volver a horario habitual"** en un día laboral con `extraDays[date]`, se llama `setExtraDay(date, null)` para eliminar `extraDays[date]`.

## D2 — Conteo unificado de citas activas y retenciones
Tanto en frontend (`profileDay` en `src/services/barberProfileService.ts`) como en backend (`functions/src/barber/extraDays.ts` y `functions/src/admin/barbers.ts` / helper compartido):
- Se consideran **activas** las citas con `status` en `['confirmed', 'awaiting_payment', 'payment_review']` (en `extraDays.ts` y `profileDay` se reemplaza el filtro `status === 'confirmed'`).
- Se consideran **retenciones activas** los documentos de `slots` de esa fecha con `status === 'held'` y `heldUntil > now`.
- Al apagar un día o al **recortar** un horario (`newStart > oldStart` o `newEnd < oldEnd`), se identifican las citas activas y retenciones cuyo `startTime` (o `extraSlots`) queda fuera del nuevo rango `[start, end)`. Si existen, la UI muestra el aviso de confirmación (*"No se cancelan: debes atenderlas igual"*) antes de ejecutar el guardado.

## D3 — Unificación de Cloud Functions (`setDayInactive` + `setExtraDay`)
- `functions/src/barber/extraDays.ts`:
  - `applyExtraDay` elimina la restricción `if (hoursOn(barber, weekdayOf(input.date)) !== null)` para permitir definir `extraDays[date]` en cualquier día dentro de la ventana `bookingDays`.
  - Limpia fechas pasadas (`d >= today`) tanto de `extraDays` como de `blockedDates` (removiendo `input.date` de `blockedDates` al guardar `hours !== null`).
- `functions/src/index.ts` / `functions/src/admin/barbers.ts`:
  - Exportar una callable reutilizable (o ampliar `setBarberDayInactive` con `resolveBarberActor`) para que tanto el **barbero** como el **admin** marquen/desmarquen `blockedDates` en el servidor, depurando fechas pasadas (`d >= today`), limpiando `extraDays[date]` al marcar inactivo y registrando en `adminLog` cuando el actor es `admin`.
  - `src/services/barberProfileService.ts` reemplaza `updateDoc` directo en `setDayInactive` por la llamada `httpsCallable`.

## D4 — UI compartida (`DayAvailabilityPanel` / `ExtraDayPanel` + barra contextual de hora)
- **Componente unificado:** Actualizar `src/components/barber-profile/ExtraDayPanel.tsx` (o renombrarlo/mantener export compatible) para manejar todos los estados del día seleccionado:
  - Switch `Trabajar este día` (`checked = !day.inactive && day.workable`, o `draft !== null` cuando está abriendo un día de descanso).
  - Subtítulo claro: `Descansas este día`, `Horario habitual: HH:00 a HH:00`, o `Horario especial solo este día: HH:00 a HH:00`.
  - Cuando está activo: tarjeta resumen con botón **`Cambiar horario`** que abre el acordeón `Desde` / `Hasta`, **`Cancelar`**, **`Guardar horario`** y **`Volver a horario habitual`** (cuando es día laboral con `day.extra !== null`).
  - Aviso de confirmación unificado cuando apagar o recortar afecta citas/retenciones activas.
- **Separación de bloqueo de horas:**
  - Si `hour !== null`: renderizar encima del botón fijo una barra contextual con **`Bloquear HH:mm solo este día`** / **`Desbloquear HH:mm`** y botón **`Soltar`** (deselecciona la hora). Si la hora tiene `reason`, `booked` o `holding`, mostrar el aviso correspondiente.
  - Botón fijo inferior: siempre **`Bloqueos recurrentes`** (abre `BlockRulesSheet`), sin cambiar nunca de texto ni de acción.
- **Consistencia Admin:** `AdminBarberServicesTab.tsx` usa exactamente el mismo flujo/componente que `BarberProfilePage.tsx`, sin `ExtraDayPanel` duplicado ni textos divergentes.

## D5 — Ventana `shop.bookingDays` y zona horaria
- `BarberProfilePage.tsx` y `AdminBarberServicesTab.tsx` pasan `catalog.data.config.bookingDays` (o el valor de `useBusinessConfig` / `loadBusinessConfig` en Admin) a `bookingDays(now, count)`.
- `agendaDefaultDays(now, bookingDaysCount)` en `src/services/agendaService.ts` acepta el parámetro opcional `bookingDaysCount` (y `BarberAgendaPage.tsx` le pasa `catalog.data.config.bookingDays`).
- `scheduleLabel` en `src/services/schedule.ts` usa `laPazDateKey(now)` de `@/lib/boliviaTime`.
