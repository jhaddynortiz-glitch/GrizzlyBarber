# Tasks: limpieza-horarios-ocupacion-y-reglas-slots

## 1. Reglas de Firestore
- [x] 1.1 Cerrar `allow update` en `barbers/{barberId}` y `allow create, delete` en `slots/{slotId}` en `firestore.rules` (dejar `allow write: if false;`).

## 2. Grilla de ocupación dinámica
- [x] 2.1 Actualizar `functions/src/admin/demand.ts` para calcular `gridHours` dinámicamente según los horarios reales (incluyendo `extraDays`) de los barberos activos en el periodo.
- [x] 2.2 Actualizar `src/services/adminDemandService.ts` y `src/components/admin/summary/OccupancyGrid.tsx` para consumir `data.gridHours` y mostrar el rango real en el encabezado.

## 3. Script de migración y Tests
- [x] 3.1 Crear `scripts/migrate-barber-schedules.mjs` (dry-run por defecto, `--apply` para escribir).
- [x] 3.2 Actualizar/agregar tests en `functions/src/admin/demand.test.ts` (horas fuera de `09:00–20:00` incluidas en `gridHours`).
- [x] 3.3 Ejecutar `npm run check` y validar que todo pase sin errores.
