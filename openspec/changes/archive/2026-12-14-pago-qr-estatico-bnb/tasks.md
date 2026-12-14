## 1. Backend

- [x] 1.1 Adelanto fijo, `StaticQrProvider`, `HOLD_MINUTES` 15 (D2) + tests
- [x] 1.2 `reportPayment` y `reviewPayment` con estado `payment_review` (D1, D2) + tests

## 2. Frontend

- [x] 2.1 Paso 4 con QR del BNB, datos de la cuenta, comprobante opcional y "Ya pagué" (D3) + tests
- [x] 2.2 Turno y Mis Citas con "Pago por verificar" (D3) + tests
- [x] 2.3 Agenda: tarjeta "Por verificar" con Confirmar / Rechazar (D4) + tests

## 3. Datos y verificación

- [x] 3.1 `storage.rules` y `firebase.json`; imagen del QR, `shop.paymentAccount` / `depositAmount` en el seed, `PAYMENT_PROVIDER=static_qr`
- [x] 3.2 `npm run check` en verde
- [x] 3.3 Responsable: seed, Functions y hosting en dev; reservar, "Ya pagué", confirmar y rechazar
