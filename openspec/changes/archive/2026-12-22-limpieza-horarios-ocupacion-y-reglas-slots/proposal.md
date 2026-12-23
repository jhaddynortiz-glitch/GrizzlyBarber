# Proposal: limpieza-horarios-ocupacion-y-reglas-slots

**Tarjeta de Trello:** `[platform-architecture] limpieza-horarios-ocupacion-y-reglas-slots` ([uODJ4pMl](https://trello.com/c/uODJ4pMl/130-platform-architecture-limpieza-horarios-ocupacion-y-reglas-slots))

## Why

Tras migrar los bloqueos de días (`setBarberDayInactive`) y horas (`toggleHourBlock`) a Cloud Functions y habilitar horarios especiales (`extraDays`) entre 06:00 y 23:00, quedan reglas permisivas heredadas en `firestore.rules` (que permiten escribir `blockedDates` y `slots` de bloqueo directo desde el cliente), una grilla de ocupación en Admin (`OccupancyGrid` / `demand.ts`) acotada a `09:00–20:00` y respaldos de campos antiguos (`shift`, `hours`, `workDays`) que conviene sanear.

## What Changes

- **Reglas de Firestore (`firestore.rules`):**
  - Cerrar la escritura directa de `barbers/{barberId}` (`blockedDates`) y de `slots/{slotId}` (`status == 'blocked'` en `create`/`delete`), dejando todas las mutaciones de disponibilidad exclusivamente en Cloud Functions (`setBarberDayInactive`, `setExtraDay`, `setWeeklySchedule`, `toggleHourBlock`).
- **Grilla de ocupación dinámica (`OccupancyGrid.tsx`, `adminDemandService.ts`, `functions/src/admin/demand.ts`):**
  - Calcular dinámicamente la lista de horas de la grilla (`hours`) según el rango mínimo/máximo trabajado por los barberos activos en el periodo (incluyendo `extraDays`, con respaldo `09:00–20:00` si no hay datos), en lugar de hardcodear `09:00–20:00`.
- **Migración de horarios heredados:**
  - Script idempotente `scripts/migrate-barber-schedules.mjs` (`--apply` opcional, por defecto dry-run) para poblar `schedule` en documentos de `barbers` que todavía dependan de `shift`/`hours`/`workDays`.

## Capabilities

### New Capabilities
*(Ninguna)*

### Modified Capabilities
- `platform-architecture`: cierre de escrituras directas del cliente en `barbers` y `slots` en `firestore.rules`.
- `admin`: grilla de ocupación (`OccupancyGrid`) dinámica según los horarios reales de los barberos.

## Impact

- `firestore.rules`, `functions/src/admin/demand.ts`, `functions/src/admin/demand.test.ts`, `src/services/adminDemandService.ts`, `src/components/admin/summary/OccupancyGrid.tsx`, `scripts/migrate-barber-schedules.mjs`.
