# Tasks: integracion-api-banco-economico-qr

## 1. Servidor

- [x] 1.1 `payments/crypto.ts`: cifrar/descifrar AES-256-CBC (D1). Test con el ejemplo del manual.
- [x] 1.2 `payments/baneco.ts`: cliente (token, `generateQR`, `statusQR`, `cancelQR`) y `BanecoPaymentProvider` (D2). Tests con `fetch` simulado: éxito, `responseCode ≠ 0`, token vencido, monto distinto, anulado.
- [x] 1.3 `payments/provider.ts`: `cancelOrder` opcional y `providerFor('baneco')` con la configuración (D6).
- [x] 1.4 `createBooking`: guardar `payment.qrImage`; vencer y liberar anulan el QR (D4). Tests.
- [x] 1.5 `banecoWebhook` (Bearer, `qrId`, respuesta del banco) y reescritura en `firebase.json` (D3). Tests.
- [x] 1.6 `reconcileBankPayments` e índice compuesto en `firestore.indexes.json` (D5). Tests.
- [x] 1.7 Secreto `BANECO_CONFIG` declarado en las funciones; `BANECO_API_URL` en `functions/.env.prueba-435d6`.

## 2. Frontend y docs

- [x] 2.1 Tipos y `bookingService`: `payment.qrImage`. `PaymentStepPage` muestra esa imagen. Tests.
- [x] 2.2 `docs/producto.md`: decisión del 2026-12-22 y modo Automático con el Banco Económico.
- [x] 2.3 `npm run check`.

## 3. Despliegue y banco

- [x] 3.1 El responsable carga `BANECO_CONFIG` en dev (`firebase functions:secrets:set BANECO_CONFIG --project dev`) y se pone `AUTO_PAYMENT_PROVIDER=baneco`. (2026-12-22: credenciales de certificación del correo del banco + token aleatorio; autenticación verificada.)
- [ ] 3.2 Desplegar en dev las funciones afectadas y el hosting; registrar con el ejecutivo la URL del aviso y el token. (Desplegado el 2026-12-22; falta que el banco registre `https://prueba-435d6.web.app/api/qrsimple/notifyPaymentQR` y el token.)
- [ ] 3.3 Probar en certificación: reserva en modo Automático, pago por el banco (imagen por correo), confirmación automática, vencimiento con `cancelQR` y pago tardío. (2026-12-22: QR generado y mostrado en el paso 4; QR `26122201016364000578` anulado al vencer, `statusQrCode` 9; aviso sin token → 401. Falta el pago de prueba.)
- [ ] 3.4 Antes del próximo `deploy:prod`: crear `BANECO_CONFIG` en prod (con pedido explícito del responsable).
