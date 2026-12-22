# Design: flujo-qr-manual-y-automatico

## Context

- `functions/src/payments/provider.ts` ya define `PaymentProvider`, `StaticQrProvider` (QR del BNB, sin aviso) y `MockPaymentProvider` (QR de prueba, estado en `payments/{orderId}.mockStatus`). Hoy se elige **uno** por proyecto con `PAYMENT_PROVIDER`.
- `paymentWebhook` → `confirmPayment` ya verifica consultando al proveedor, es idempotente y distingue `confirm | late | noop | ignored`.
- El paso 4 ya muestra dos variantes: `payment.qrPayload === ''` → QR estático + `ReportPaymentForm`; si no → QR dinámico + "Ya realicé la transferencia" → "Detectando transferencia…".

## Decisions

### D1. El modo vive en `business_config/shop.qrVerificationMode`

`'manual' | 'auto'`, ausente = `'manual'`. Lo escribe solo `updateBusinessConfig` (ya valida admin, Zod y registra en `adminLog`). La UI usa `SegmentedTabs`/chips como en Figma: "Manual · Comprobante" y "Automático · API", con la ayuda "Manual: el cliente sube comprobante y el barbero aprueba. Automático: la API del banco confirma al instante."

### D2. Proveedor por cita, no por proyecto

- `createBooking` lee `qrVerificationMode` en la misma lectura de `business_config/shop` que ya hace y usa `providerFor('static_qr')` (manual) o `providerFor(AUTO_PAYMENT_PROVIDER)` (auto).
- El nombre queda en `payments/{orderId}.provider` (ya existe) y en `appointments.payment.provider` (nuevo), para que el webhook, la simulación y el paso 4 usen siempre el proveedor con el que nació la cita. Así un cambio de modo no afecta a las citas en curso.
- `paymentWebhook`: prueba `parseNotification` del proveedor automático configurado; luego `confirmPayment` con el proveedor del documento `payments`. `simulatePayment`/`simulateExpiry` exigen que el pago de la cita sea `mock`.
- `PAYMENT_PROVIDER` se elimina de los `.env`; `AUTO_PAYMENT_PROVIDER` solo en prueba (`mock`). Defensa extra: `providerFor('mock')` falla si el proyecto es `grizzly-barber-prod`.

### D3. Activar Automático solo si hay proveedor

`updateBusinessConfig` rechaza `auto` con `failed-precondition` "El cobro automático todavía no está disponible." cuando `AUTO_PAYMENT_PROVIDER` no está definido. Si aun así el modo quedó en `auto` y el proveedor desaparece, `createBooking` vuelve a Manual (registra un aviso en el log) para no dejar a nadie sin poder reservar.

### D4. Pago tardío = devolución pendiente visible

En `confirmPayment`, el resultado `late` además actualiza la cita: `depositStatus: 'refund_pending'` (solo si la cita existe y no está `confirmed`). `getAdminBookings` lista las `expired` que tienen `refund_pending` o `refunded` (siguen fuera las demás vencidas). `markRefundDone` ya funciona con ellas. En Canceladas del cliente, `depositLabel` revisa `refund_pending`/`refunded` antes del caso "Sin cobro" de las vencidas.

### D5. Paso 4 automático sin botón

Con QR dinámico se muestra el estado "Detectando transferencia…" desde el inicio (el servidor confirma por el aviso del banco; el botón no aportaba nada). El panel de simulación aparece cuando `payment.provider === 'mock'`.

## Risks / Trade-offs

- Sin banco real el modo Automático solo se prueba con el simulador en dev. Aceptado: el banco es otra tarjeta.
- Anular el QR del banco al vencer o liberar (`cancelQR`) queda para la integración del banco, que sumará ese método a `PaymentProvider`.
