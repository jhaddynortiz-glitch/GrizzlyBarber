## 1. Servidor

- [x] 1.1 `functions/src/admin/demand.ts`: `buildOccupancy`, `buildRetention`, `slowSlots` (D2–D4) y `getAdminDemand` con `requireAdmin` (D1).
- [x] 1.2 Tests: jornada y días extra, bloqueos recurrentes y sueltos, estados que ocupan, 2 personas, celdas sin disponibles, niveles, cupos, recorte a hoy, retención (nuevos, recurrentes, sin volver, frecuencia, walk-in sin cliente), horas flojas.

## 2. Frontend

- [x] 2.1 `src/services/adminDemandService.ts` y componentes `OccupancyGrid`, `WeekdaySlots`, `ClientRetention`.
- [x] 2.2 Pestaña Demanda en `AdminSummaryPage` con carga, vacío, error y botón de cupón + tests.

## 3. Cierre

- [x] 3.1 `docs/componentes.md` y `npm run check`.
- [x] 3.2 Desplegar en dev y probar con los datos de dev.
