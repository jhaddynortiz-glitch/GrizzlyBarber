# Proposal: horario-por-barbero

> Tarjeta de Trello: [`[barbero] horario-por-barbero`](https://trello.com/c/5cmawz4U) · Pedido del responsable (2026-11-28)

## Why

Hoy cada barbero tiene uno de dos turnos fijos: mañana (9:00–14:00) o tarde (14:00–21:00). El horario real no encaja ahí: por ejemplo, un barbero atiende desde las 9:00 hasta la tarde.

## What Changes

- **Horario libre por barbero:** `hours: { start, end }` en horas en punto, por ejemplo `{ start: 9, end: 19 }`.
  - Los bloques de 1 h van desde `start` hasta `end − 1`, en el ejemplo de 9:00 a 18:00.
  - El horario es el mismo para todos los días que trabaja (decisión del responsable).
- **Lo define el responsable** en `seed-data.json`. El barbero no lo edita desde la app, igual que los días laborables hoy.
- **Toda la app usa el horario del barbero:** paso 3, agenda, walk-in, Mi Perfil, la hoja "Bloquear hora" y las Functions (`createBooking`, `registerWalkIn`, `setBlockRule`).
- **Las tarjetas de barbero** (Inicio y paso 2) muestran **"9:00 – 19:00 · Sillón 1"** en lugar de "Turno tarde · Sillón 1".
- **Compatibilidad:** si un barbero no tiene `hours`, se usa su turno como hasta ahora.
- **Validación del seed:** `start` y `end` enteros con 6 ≤ `start` < `end` ≤ 23.
- **Marco y Luis:** ✏️ horario por confirmar (ver la pregunta abajo).

**Fuera de alcance:** horario distinto por día, que el barbero edite su horario, horas de entrada no en punto.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Horario de atención por barbero".

## Impact

- **Functions:** `blockStarts` acepta el barbero; `rules.ts`, `walkIn.ts` y `blockRules.ts`.
- **Frontend:**
  - `blockStarts` en `availabilityService`.
  - `agendaDay`, `profileDay` y `BlockRulesSheet`.
  - `shiftLabel` pasa a `scheduleLabel(barber)`.
  - Tipos.
- **Datos:** `seed-data.json` y la validación del seed.
- **Deploy:** `npm run seed`, `deploy:backend` y `deploy:hosting`.
