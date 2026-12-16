## 1. Servidor

- [x] 1.1 `functions/src/admin/summary.ts`: `parseSummaryInput` (Zod), `periodRanges` (periodo, anterior, mes, rango de consulta) y `buildSummary` puro (D1–D2).
- [x] 1.2 Tests de `summary.test.ts`: día/semana/mes y cruces de mes y año, variación (sube, baja, anterior 0), QR vs efectivo, app/local, canceladas (sin liberadas ni vencidas), semanas del mes con la mejor, ranking por barbero, días con punto.
- [x] 1.3 `getAdminSummary` en `functions/src/index.ts` con `requireAdmin`, una consulta por `date` y lectura de `barbers`.

## 2. Frontend

- [x] 2.1 `src/services/adminSummaryService.ts` con tipos y errores.
- [x] 2.2 Componentes `GrossIncomeCard`, `SummaryStats`, `WeeklyIncomeChart`, `BarberPerformance` en `src/components/admin/summary/`.
- [x] 2.3 `AdminSummaryPage`: pestañas por `?tab=`, periodo, `CashCalendar`, carga, vacío, error y reintento; ruta índice de `/admin`.
- [x] 2.4 Tests de la pantalla (pestañas, periodo, estados, variación, ranking) con el servicio simulado.

## 3. Cierre

- [x] 3.1 `docs/componentes.md` y `npm run check`.
- [ ] 3.2 Comparar con el frame `12-5575`, desplegar en dev (`deploy:backend`, `deploy:hosting`) y probar con datos de dev.
