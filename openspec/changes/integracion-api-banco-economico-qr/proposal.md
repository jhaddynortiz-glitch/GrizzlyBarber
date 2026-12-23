# Proposal: integracion-api-banco-economico-qr

Tarjeta Trello: **[pagos] integracion-api-banco-economico-qr** (https://trello.com/c/AtS23trX). Depende de `[pagos] flujo-qr-manual-y-automatico` (en `main`, falta probarla en dev). Fuente técnica: *API Market · Especificaciones Técnicas v1.4.0* y *Cobros QR – Baneco* del Banco Económico S.A.

## Why

El modo **Automático · API** de Negocio › Ajustes hoy solo funciona con el proveedor simulado. Para que el banco confirme solo el adelanto, sin que el barbero revise comprobantes, hay que conectar la API **Pago Simple QR** del Banco Económico detrás de `PaymentProvider`.

Decisión del responsable (2026-12-22): el admin elige el modo. **Manual** (por defecto) sigue con el **QR estático del BNB**; el **Banco Económico** se usa **solo si el admin elige Automático**.

## What Changes

- Nuevo `BanecoPaymentProvider` (Cloud Functions), elegido con `AUTO_PAYMENT_PROVIDER=baneco`:
  - `authenticate` con token JWT reutilizado hasta que venza.
  - `generateQR` por reserva: `transactionId` = id de la cita, cuenta cifrada, `BOB`, adelanto calculado en el servidor, `singleUse: true`, `modifyAmount: false`, vencimiento del día. La imagen del QR (base64) se muestra en el paso 4.
  - `statusQR` para verificar: solo cuenta como pagado `statusQrCode = 1` con el mismo monto y moneda.
  - `cancelQR` cuando la cita vence o el cliente libera el horario.
  - Cifrado AES-256-CBC local (IV aleatorio al inicio, PKCS7, base64), comprobado contra el ejemplo del manual.
- **Aviso de pago del banco:** nueva función HTTP `banecoWebhook`, publicada también en `/api/qrsimple/notifyPaymentQR` del hosting. Exige un **Bearer Token propio**, ubica la orden por `qrId`, verifica con `statusQR` antes de confirmar (idempotente; pago tardío → devolución pendiente) y responde `{ "responseCode": 0, "message": "" }`.
- **Contingencia:** tarea programada cada 5 min que consulta `statusQR` de los cobros del banco pendientes o vencidos de las últimas 24 h, por si el aviso no llegó (el banco reintenta solo 10 veces, 1 por segundo).
- **Credenciales** solo en Firebase Secrets: un secreto `BANECO_CONFIG` (usuario, contraseña, llave AES, cuenta, token del aviso). URL del banco por proyecto (`BANECO_API_URL`): certificación en dev, producción cuando se active.
- `docs/producto.md`: decisión del 2026-12-22 y datos del modo Automático.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `pagos`: nuevo requisito "Cobro automático con el Banco Económico" (QR por reserva con su imagen en el paso 4, verificación, aviso protegido, anulación y conciliación); "Credenciales" nombra el secreto. Se archiva después de `flujo-qr-manual-y-automatico`.

## Impact

- **Functions:** `payments/baneco.ts` (nuevo) y `payments/crypto.ts` (nuevo), `payments/provider.ts` (`cancelOrder` opcional, `providerFor('baneco')`), `index.ts` (`banecoWebhook`, `reconcileBankPayments`, secreto en `createBooking`, `expireHolds`, `releaseHold`), `booking/store.ts` y `booking/release.ts` (anular el QR), `firestore.indexes.json`.
- **Hosting:** `firebase.json` reescribe `/api/qrsimple/notifyPaymentQR` a `banecoWebhook`.
- **Frontend:** `PaymentStepPage` y tipos (`payment.qrImage`).
- **Entornos:** el responsable carga `BANECO_CONFIG` con `firebase functions:secrets:set` (nunca en el chat ni en el repo). **Prod también necesita el secreto** (aunque sea vacío) antes del próximo `deploy:prod`, porque las funciones lo declaran; el agente no lo crea en prod sin pedido explícito.
- **Banco:** registrar con el ejecutivo de negocios la URL del aviso y el Bearer Token.
