# Design: cita-pendiente-hasta-cierre

## D1 — Lecturas

- **Cliente:** `watchClientConfirmed(uid)` = `where('clientId','==',uid), where('status','==','confirmed')`. Usa el índice `clientId + status`, que ya existe. La pestaña Próximas usa esta lectura en lugar de "desde hoy".

## D2 — Cliente

- `upcomingFrom(list)`: todas las `confirmed`, ordenadas por inicio.
- `countdownLabel(start, end, now)`:
  - `now >= end` → "Esperando cierre del barbero".
  - `start ≤ now < end` → "En curso".
  - Antes del inicio, igual que hoy.
- `UpcomingAppointmentCard`: si `now >= start`, no muestra "Cancelar cita" y muestra en su lugar la nota (texto `on-surface-variant`, ícono de reloj).
