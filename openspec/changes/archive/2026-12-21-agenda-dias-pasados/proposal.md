# Proposal: Agenda con días pasados y búsqueda por rango (`agenda-dias-pasados`)

## Why
Actualmente la agenda del barbero (`/barbero/agenda`) solo muestra **hoy y los próximos 9 días** (`bookingDays`). Si un barbero olvida confirmar/cobrar o marcar como *No se presentó* una cita de ayer o de días anteriores, ya no puede verla en su agenda ni cerrarla.

## What Changes
- Ampliar la tira de días de `BarberAgendaPage` para mostrar **7 días anteriores + hoy + próximos 9 días** (17 días), manteniendo **Hoy** seleccionado por defecto.
- Agregar un botón compacto junto al selector de días (p. ej. `Buscar fechas` con ícono de calendario) que permita elegir un **rango personalizado (`Desde` – `Hasta`)** para consultar días pasados más antiguos, con opción rápida de volver a la vista habitual (`Hoy`).
- Adaptar la lectura en Firestore (`watchBarberAppointments`) para consultar por rango (`date >= from && date <= to`) usando el índice existente `(barberId, date, startTime)` sin requerir nuevos índices.
- Mantener en días pasados las pestañas (`Todos`, `Pendientes`, `Terminadas`, `Canceladas`), la ficha del cliente y las acciones de cierre (`Cobrar / Confirmar`, `No se presentó / Cancelar`), ocultando acciones exclusivas de hoy/futuro (*walk-in*, bloquear hora).

## Out of Scope
- Edición retroactiva de citas ya `completed` o `cancelled`.
- Cambios en las reglas de seguridad de Firestore (el barbero ya puede leer sus propias citas por `barberId`).

## Reference
- Trello: `[barbero] agenda-dias-pasados` (`https://trello.com/c/qnkDvL1m/124-barbero-agenda-dias-pasados`)
- Spec: `openspec/specs/agenda-barbero/spec.md`
