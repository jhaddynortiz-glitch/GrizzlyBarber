## 1. Medición (servidor)

- [x] 1.1 `functions/src/metrics/funnel.ts`: esquema Zod, `trackFunnelEvent` con deduplicación por sesión y día y límite de vistas (D1–D2).
- [x] 1.2 Trigger `countConfirmedBooking` de confirmadas y reservas por servicio, sin doble conteo (D4).
- [x] 1.3 Tests: primer evento suma, repetido no suma, vistas por servicio y límite, entrada inválida, confirmadas (de pago, gratis, walk-in excluido, reintento).
- [x] 1.4 Reglas: `metrics_daily/**` sin lectura ni escritura desde la app; test estático.

## 2. Medición (web)

- [x] 2.1 `src/services/funnelService.ts` (sessionId en `sessionStorage`, envío sin esperar, errores silenciosos) + test.
- [x] 2.2 Informar los pasos en Inicio, `ServicesMenu` y pasos 1–3 (D3) + tests.

## 3. Pestaña Conversión

- [x] 3.1 `functions/src/admin/conversion.ts`: `buildConversion` puro y `getAdminConversion` con `requireAdmin` (D5) + tests de %, caídas, pagos QR, servicios y cancelaciones.
- [x] 3.2 `src/services/adminConversionService.ts` y componentes `ConversionCard`, `FunnelChart`, `QrPaymentResult`, `ServiceViews`, `CancellationReasons`.
- [x] 3.3 Pestaña Conversión en `AdminSummaryPage` con carga, vacío y error + tests.

## 4. Cierre

- [x] 4.1 `docs/producto.md` §8 (`metrics_daily`), `docs/componentes.md` y `npm run check`.
- [x] 4.2 Desplegar en dev (`deploy:backend`, `deploy:hosting`), recorrer el embudo y comprobar los contadores y la pestaña.
