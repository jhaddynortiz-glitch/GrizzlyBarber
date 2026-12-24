## 1. Documentación

- [x] 1.1 `docs/producto.md`: §8, campos de visitas en `adminClients` y la colección `retention_daily` (solo servidor, sin datos personales); registro de decisiones del 2026-12-24 (retención con foto diaria y agregados, sin leer el historial).

## 2. Lógica pura (functions)

- [x] 2.1 `functions/src/admin/retention.ts`: `retentionFromTotals` (D1) y `visitFields` (D2). Tests.
- [x] 2.2 `snapshotsFromVisits` (fotos día a día desde las fechas de visita por cliente) y `correctedSnapshot` (D4). Tests.
- [x] 2.3 **Test de comparación:** con un conjunto de visitas variado (clientes nuevos, recurrentes, sin volver, varias visitas el mismo día, visitas posteriores al período), `buildRetention` y el cálculo nuevo, en vivo y con fotos, dan lo mismo para períodos de día, semana y mes, pasados y hasta hoy.

## 3. Índice y fotos (functions)

- [x] 3.1 `buildClientRow` agrega `firstVisit`, `visitDays`, `visitSpan` y `visitDates` (D2). Ajustar los tests de `clientIndex`.
- [x] 3.2 `getRetention(db, period, reference, today)`: agregados en vivo (D3), fotos (D4) y el cálculo de siempre con `logger.warn` si falta una foto. Tests con un Firestore simulado: cuenta las lecturas y comprueba que no lee `appointments` cuando hay fotos.
- [x] 3.3 `getAdminDemand` usa `getRetention` y deja de leer todas las citas completadas.
- [x] 3.4 `writeRecentSnapshots` y el trabajo nocturno `snapshotRetention` (`15 0 * * *`, `America/La_Paz`) en `index.ts`. Tests.
- [x] 3.5 `firestore.rules`: `retention_daily` cerrada y test de reglas. `firestore.indexes.json`: índice compuesto `adminClients (firstVisit, visitDays, visitSpan)` para la suma (D3).

## 4. Scripts

- [x] 4.1 `scripts/backfill-retention-daily.mjs` (simulación, `--apply`, `--prod` con confirmación), con `npm run backfill-retention-daily` y `backfill-retention-daily:prod` (D5). Solo escribe en `retention_daily`. Test de la lógica en `scripts/lib`.

## 5. Calidad y pruebas

- [x] 5.1 `npm run check` pasa.
- [x] 5.2 Desplegar en pruebas (reglas, `getAdminDemand`, `snapshotRetention` y los disparadores de `adminClients`, por nombre), correr en dev `backfill-admin-clients` y `backfill-retention-daily` (simulación y después `--apply`) y comparar la retención de Demanda con el cálculo de siempre para hoy, la semana, el mes y un mes pasado.
- [ ] 5.3 **Cargar el dato en prod:** solo a pedido explícito del responsable, después de `npm run deploy:prod`: correr `backfill-admin-clients:prod` y `backfill-retention-daily:prod`.
