# Tasks: Agenda con días pasados y búsqueda por rango (`agenda-dias-pasados`)

## 1. Servicio de Agenda (`src/services/agendaService.ts`)
- [x] Agregar `agendaDefaultDays(now)` (7 días antes + hoy + 9 días siguientes) y `agendaRangeDays(from, to)` (máx. 31 días).
- [x] Actualizar `watchBarberAppointments` para consultar por rango (`date >= from` y `date <= to`) usando el índice existente `(barberId, date, startTime)`.

## 2. Selector de días y búsqueda por rango (`src/components/agenda/` + `src/pages/BarberAgendaPage.tsx`)
- [x] Actualizar `AgendaDayPicker.tsx` para etiquetar `Hoy` y centrar el scroll inicial en el día seleccionado.
- [x] Agregar el botón `Buscar fechas` y el selector de rango (`Desde` – `Hasta` + atajos y botón para volver a la vista normal) en `BarberAgendaPage.tsx` (o componente dedicado documentado en `docs/componentes.md`).
- [x] Asegurar que `BarberAgendaPage.tsx` seleccione `Hoy` por defecto, filtre `watchTakenSlots` a `>= todayKey`, oculte bloquear/desbloquear hora en días pasados y mantenga Cobrar / No se presentó en citas pendientes pasadas.
- [x] Agregar banner no invasivo de citas pasadas sin finalizar con botón `Revisar` en `BarberAgendaPage.tsx` y marcador visual en `AgendaDayPicker.tsx`.

## 3. Pruebas y verificación
- [x] Agregar tests unitarios en `src/services/agendaService.test.ts` y `src/pages/BarberAgendaPage.test.tsx`.
- [x] Cubrir en `BarberAgendaPage.test.tsx` el banner de citas pasadas sin finalizar y el botón `Revisar`, y crear el frame de notificaciones en Figma (`Produccion`).
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate agenda-dias-pasados` y `npm.cmd run check` hasta pasar sin errores.
