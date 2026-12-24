## 1. Documentación

- [x] 1.1 `docs/producto.md`: §8, campo `bookings` de `metrics_daily`, y registro de decisiones del 2026-12-24 (métricas del panel con agregados diarios; hoy y los días futuros en vivo).

## 2. Agregado diario (functions)

- [x] 2.1 `functions/src/admin/dailyBookings.ts`: `aggregateDay` (D1) y `bookingFieldsChanged` (D4), ambas puras. Tests.
- [x] 2.2 `loadBookingDays` (D3): días cerrados desde `metrics_daily`, respaldo por grupos de días seguidos y hoy y los días futuros en vivo. Tests con un Firestore simulado: no lee citas de los días con agregado, lee las de los días sin agregado y agrupa los días seguidos.
- [x] 2.3 `rebuildBookingDay`, `closeRecentDays`, el disparador `aggregateBookingDay` y el trabajo nocturno `closeBookingDays` en `index.ts` (D4). Los agregados se escriben con `mergeFields`. Tests: una cita pasada recalcula su día, una de hoy o futura no escribe, y no se pisan los contadores del embudo.

## 3. Pantallas (functions)

- [x] 3.1 `buildSummary` y `getAdminSummary` a partir de los días (D2, D3).
- [x] 3.2 `buildConversion` y `getAdminConversion` a partir de los días, reutilizando los documentos de `metrics_daily` del embudo.
- [x] 3.3 `listAdminBarbers`: cortes e ingresos del mes desde los días.
- [x] 3.4 **Tests de comparación:** con el cálculo anterior copiado como referencia en el test, Caja (día, semana y mes, pasados y actuales, con semanas, barberos y calendario), Conversión y Barberos dan lo mismo, con todos los días cerrados con agregado, sin agregado y mezclados.
- [x] 3.5 `previewRemoveBarber` y `removeBarberInDb` leen solo los horarios de las fechas de las citas por mover, en grupos de 30, y ninguno si no hay citas (D6). Tests: mismo plan que antes y consultas solo de esas fechas.

## 4. Scripts

- [x] 4.1 `scripts/backfill-bookings-daily.mjs` (simulación, `--apply`, `--prod` con confirmación), con `npm run backfill-bookings-daily` y `backfill-bookings-daily:prod` (D5). Solo escribe `bookings` en `metrics_daily`. Test de la lógica en `scripts/lib`.

## 5. Calidad y pruebas

- [x] 5.1 `npm run check` pasa.
- [x] 5.2 Desplegar en pruebas (`getAdminSummary`, `getAdminConversion`, `getAdminBarbers`, `previewRemoveBarber`, `removeBarber`, `aggregateBookingDay` y `closeBookingDays`, por nombre), correr el script en dev (simulación y después `--apply`) y comparar Caja, Conversión y Barberos con el cálculo anterior para hoy, la semana, el mes y un mes pasado.
- [ ] 5.3 **Cargar el dato en prod:** solo a pedido explícito del responsable, después de `npm run deploy:prod`: correr `backfill-bookings-daily:prod`.
