## 1. Backend (functions/)

- [x] 1.1 Paquete `functions/` (TS, Node 22, lint, Vitest), `firebase.json` y script `deploy:backend` (D1)
- [x] 1.2 Reglas puras: hora de Bolivia, validación del bloque, adelanto, código (D2) + tests
- [x] 1.3 `PaymentProvider` y `MockPaymentProvider`; selección por `PAYMENT_PROVIDER` (D4) + tests
- [x] 1.4 `createBooking` con transacción, liberación de retenciones previas y manejo de fallo del proveedor (D3) — decisiones puras con tests; adaptadores de Firestore finos, se prueban en el despliegue (sin emuladores)
- [x] 1.5 `confirmPayment`, `paymentWebhook`, `simulatePayment` (D5) — `confirmationOutcome` con tests (válida, duplicada, tardía); falsa y ajena se validan en el despliegue
- [x] 1.6 `expireHolds` y `simulateExpiry` (D6)

## 2. Firestore

- [x] 2.1 Reglas de `appointments` y `payments` (D7)
- [x] 2.2 Índices `appointments (status, paymentDeadline)` y `(clientId, status)`

## 3. Frontend

- [x] 3.1 `bookingService` (llamables, escucha de la cita, errores) + tests
- [x] 3.2 Store: `appointmentId`, limpieza al cambiar selección, `completeBooking` + tests
- [x] 3.3 Componentes `BookingSummary`, `QrPanel` (QR + descarga), `Countdown`
- [x] 3.4 `PaymentStepPage` con la máquina de estados, reanudación, panel de simulación (D8) + tests
- [x] 3.5 Paso 3: el bloque retenido por el propio cliente se ve libre + test
- [x] 3.6 Ruta `/reservar/confirmado` (placeholder) y `.env.example` (`VITE_PAYMENT_PROVIDER`)

## 4. Verificación

- [x] 4.1 `npm run check` en verde (incluye functions)
- [x] 4.2 El responsable ejecuta `npm run deploy:backend`; prueba de punta a punta en el navegador (pago simulado y vencimiento) contra el Figma `269-8773` — ✅ desplegado y aprobado por el responsable
