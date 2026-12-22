# Design: Agenda con días pasados y búsqueda por rango (`agenda-dias-pasados`)

## 1. Generación de días y consultas en Firestore (`src/services/agendaService.ts`)
- **`agendaDefaultDays(now: Date): string[]`**: genera los 7 días anteriores (`addLaPazDays(today, -7)` .. `-1`), `today` y los próximos 9 días (`bookingDays(now)`), total 17 días en orden cronológico.
- **`agendaRangeDays(from: string, to: string): string[]`**: genera los días entre `from` y `to` (validando `from <= to` y un máximo razonable de 31 días por consulta para mantener fluidez en UI).
- **`watchBarberAppointments(barberId, fromDate, toDate, onChange, onError)`**: cambia de `where('date', 'in', days)` a `where('barberId', '==', barberId), where('date', '>=', fromDate), where('date', '<=', toDate)`. Esto aprovecha el índice compuesto existente `(barberId ASC, date ASC, startTime ASC)` en `firestore.indexes.json` sin límite de 30 valores de `in` y sin crear índices nuevos.
- **`watchTakenSlots`**: solo necesita observar `days.filter((d) => d >= todayKey)` (en días pasados no hay holds ni bloqueos futuros relevantes). Si un día pasado tuvo un bloqueo puntual en `slots`, basta observar los `>= today` o hasta 30 días sin exceder el límite de Firestore `in`.

## 2. UI: `AgendaDayPicker` y filtro de rango (`src/components/agenda/AgendaDayPicker.tsx` y `AgendaRangeSheet` / popover inline)
- En `BarberAgendaPage.tsx`:
  - `picked` inicia en `null`, pero el fallback de `selected` busca primero `todayKey` (`agenda.find((d) => d.date === (picked ?? todayKey)) ?? agenda[0] ?? null`) para que siempre abra en **Hoy** aunque la tira empiece hace 7 días.
  - En `AgendaDayPicker`: marca el botón de **Hoy** con un indicador sutil (`Hoy`) y hace `scrollIntoView({ inline: 'center', block: 'nearest' })` al montar cuando el día activo es Hoy, para que los 7 días anteriores queden a la izquierda accesibles con scroll.
  - Junto al título/selector de días: botón compacto con ícono `Calendar` (`Buscar fechas` / muestra el rango activo si hay filtro, p. ej. `10 Dic – 18 Dic` + `×` para volver a Hoy).
  - Al pulsar el botón se abre un `BottomSheet` ligero (`AgendaDateRangeSheet` o inline en `BarberAgendaPage`) con dos `TextField` `type="date"` (`Desde`, `Hasta`, con tope máximo de 31 días), atajos rápidos (`Últimos 7 días`, `Últimos 15 días`, `Mes anterior`) y botón `Aplicar rango` / `Volver a vista actual`.
  - Si el día seleccionado es pasado (`selected.date < todayKey`): `onToggleBlock` / botones de bloquear hora no se muestran (se oculta el control en `Timeline` cuando `day.date < todayKey`).
- **Avisos no invasivos de citas pasadas sin finalizar (`BarberAgendaPage.tsx` y `AgendaDayPicker.tsx`):**
  - Se calculan `pastUnclosed`: citas de la lista cargada con `a.date < todayKey` y `(a.status === 'confirmed' || a.status === 'payment_review')`, ordenadas por fecha ascendente.
  - Si `pastUnclosed.length > 0`, se muestra un banner superior (`role="status"`) con ícono de alerta, cantidad de citas sin finalizar y botón **`Revisar`** (salta al `date` más antiguo de `pastUnclosed` y cambia a la pestaña `pendientes`).
  - En `AgendaDayPicker`: cuando `day.date < todayKey` y `day.counts.pending > 0` (o tiene `payment_review`), muestra un indicador visual (`● N pend.` en `primary`).
- Actualizar `docs/componentes.md` si se añade un componente nuevo o se amplía `AgendaDayPicker`.

## 3. Verificación
- Tests unitarios en `src/services/agendaService.test.ts` (`agendaDefaultDays`, `agendaRangeDays`, consulta por rango) y `src/pages/BarberAgendaPage.test.tsx` (inicia en Hoy, muestra 7 días anteriores, permite buscar rango de fechas, permite cobrar una cita pendiente de ayer y oculta walk-in/bloquear en días pasados).
