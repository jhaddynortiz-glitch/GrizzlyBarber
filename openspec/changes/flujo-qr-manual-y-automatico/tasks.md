# Tasks: flujo-qr-manual-y-automatico

## 1. Servidor

- [x] 1.1 `payments/provider.ts`: `providerFor(name)` por nombre (`static_qr`, `mock`), rechazo de `mock` en `grizzly-barber-prod`, helper `autoProviderName()` desde `AUTO_PAYMENT_PROVIDER`. Tests.
- [x] 1.2 `booking/store.ts` `createBooking`: elegir proveedor según `qrVerificationMode` (D2, D3) y guardar `payment.provider`. Tests de ambos modos y del respaldo a Manual.
- [x] 1.3 `confirmPayment`: en pago tardío, cita con `depositStatus: 'refund_pending'` (D4). Tests (tardío, duplicado, falso).
- [x] 1.4 `index.ts`: `paymentWebhook`, `simulatePayment` y `simulateExpiry` con el proveedor del pago; quitar `PAYMENT_PROVIDER` de `functions/.env.*` y sumar `AUTO_PAYMENT_PROVIDER=mock` en prueba.
- [x] 1.5 `admin/businessConfig.ts`: campo `qrVerificationMode` en Zod y escritura; rechazo de `auto` sin proveedor (D3). Tests.
- [x] 1.6 `admin/bookings.ts`: listar vencidas con `refund_pending`/`refunded`. Tests.

## 2. Frontend

- [x] 2.1 Tipos (`BusinessConfig`, `AppointmentPayment.provider`) y `adminConfigService` (cargar/guardar el modo, `manual` por defecto).
- [x] 2.2 `BusinessSettingsTab`: selector "Flujo de verificación QR" según Figma `46-7646`. Tests.
- [x] 2.3 `PaymentStepPage`: Automático muestra "Detectando transferencia…" desde el inicio; panel de simulación si `payment.provider === 'mock'`; quitar `VITE_PAYMENT_PROVIDER`. Tests.
- [x] 2.4 `cancelledLabels`: pago tardío muestra "Devolución en proceso" / "Adelanto devuelto". Tests.
- [x] 2.5 Docs: `docs/producto.md` (P2c ✅, §8 `business_config/shop.qrVerificationMode`) y `docs/componentes.md` si cambia algún componente.
- [x] 2.6 `npm run check`.

## 3. Despliegue

- [ ] 3.1 Desplegar en dev (funciones afectadas sin borrar las de otros, y hosting) y probar: modo Manual igual que hoy; modo Automático con "Simular pago recibido" y "Simular vencimiento" + pago tardío en Reservas › Incidencias. Sin datos que cargar en prod.
