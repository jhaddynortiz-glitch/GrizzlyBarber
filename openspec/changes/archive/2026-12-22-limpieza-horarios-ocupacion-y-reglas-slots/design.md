# Design: limpieza-horarios-ocupacion-y-reglas-slots

## D1 — `firestore.rules`
- `match /barbers/{barberId}`: `allow write: if false;` (todas las escrituras pasan por Cloud Functions: `setBarberDayInactive`, `setExtraDay`, `setWeeklySchedule`, `setOffering`, `updateBarberProfile`, `setBlockRule`).
- `match /slots/{slotId}`: `allow write: if false;` (`toggleHourBlock` y reservas/retenciones corren por Admin SDK).

## D2 — `OccupancyGrid` dinámico (`demand.ts` + `adminDemandService.ts` + `OccupancyGrid.tsx`)
- `demand.ts`: agrega `gridHours: string[]` a `AdminDemand` (calculado recorriendo las fechas del periodo y los barberos activos con `hoursOnDate(barber, date)`, tomando `[minStart, maxEnd)` y rellenando por hora; si no hay ningún horario, usa `GRID_HOURS` `09:00–20:00` como respaldo).
- `OccupancyGrid.tsx`: usa `data.gridHours ?? GRID_HOURS` y muestra el rango real en el título (`Ocupación por hora (HH:00 – HH:00)`).

## D3 — Script de migración `scripts/migrate-barber-schedules.mjs`
- Lee `barbers` en Firestore; para cualquier documento sin `schedule` (o con `schedule == null`), calcula `schedule` desde `shift`/`hours`/`workDays` (o el de `business_config/shop`) y en modo `--apply` lo escribe en `barbers/{id}`.
