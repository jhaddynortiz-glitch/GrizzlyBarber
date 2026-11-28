# Design: agenda-tabs-formato

## D1 — Datos

`AgendaBlock.cancelled: Appointment[]` guarda las citas `cancelled` o `no_show` de esa hora. Las horas del día son la unión de:

- los bloques del turno,
- las horas de las citas activas,
- las horas de las canceladas.

## D2 — UI

`HourRow({ time, dim })` dibuja la columna de la hora (48 px, `font-display` 14 px 700, atenuada si `dim`) y el contenido en columna con `gap-3`.

- **"Todos":** por bloque, primero las tarjetas canceladas y luego el estado del bloque (cita activa, Bloqueado, Reservando…, Libre o Libre con walk-in).
- **Pendientes, Finalizado y Cancelados:** cada cita en su `HourRow`, con `dim` desde su hora de inicio.
