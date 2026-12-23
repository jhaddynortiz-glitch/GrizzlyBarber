# Design: integracion-api-banco-economico-qr

## Context

- `flujo-qr-manual-y-automatico` ya elige el proveedor por reserva (`AUTO_PAYMENT_PROVIDER`), guarda `payment.provider` en la cita y en `payments`, verifica los avisos consultando al proveedor (`confirmPayment`) y deja los pagos tardíos como devolución pendiente.
- API del banco (manual v1.4.0): REST/JSON, JWT de `POST /api/authentication/authenticate`, `POST /api/qrsimple/generateQR`, `DELETE /api/qrsimple/cancelQR`, `GET /api/qrsimple/v2/statusQR/{qrId}`, `GET /api/qrsimple/v2/paidQR/{yyyyMMdd}`. Todas las respuestas traen `responseCode` (≠ 0 = error) y `message`.
- Los QR del ambiente de certificación no se pagan con apps reales: el banco paga a pedido si se le envía la imagen por correo.

## Decisions

### D1. Cifrado local AES-256-CBC

El manual solo dice "AES, llave de 256 bits". Con su ejemplo (`1234` + llave `40A318B2…` → `KJAzqjmw…`) se comprobó el formato: llave = los 32 caracteres en UTF-8, **AES-256-CBC**, **IV aleatorio de 16 bytes antepuesto** al texto cifrado, relleno PKCS7, todo en base64. `payments/crypto.ts` cifra y descifra así; el test usa ese ejemplo del manual. No se llama a `/api/authentication/encrypt` (enviaría la llave por la red).

### D2. Proveedor `baneco`

- `createOrder`: `generateQR` con `transactionId` = id de la cita, `accountCredit` cifrado, `currency: 'BOB'`, `amount` con 2 decimales, `description` ≤ 60 caracteres ("Adelanto Grizzly Barber · DD/MM HH:mm"), `dueDate` = fecha de hoy en Bolivia, `singleUse: true`, `modifyAmount: false`. `orderId = baneco_<qrId>`; la imagen va a la cita como `payment.qrImage` (data URL PNG) y `qrPayload` guarda el `qrId` (no vacío = cobro con QR propio).
- `getStatus(orderId)`: `statusQR(qrId)`. `1` con un pago de igual monto y moneda → `paid`; `9` → `expired`; lo demás → `pending`. Un monto distinto se registra en el log y no confirma.
- `cancelOrder(orderId)`: `cancelQR`. Nuevo método **opcional** de `PaymentProvider`.
- Token JWT en memoria hasta 60 s antes de su `exp`; si una llamada responde 401, se renueva una vez.
- Tiempo de espera de 10 s por llamada. `responseCode ≠ 0` o error HTTP → excepción con el `message` del banco en el log (nunca credenciales).

### D3. Aviso del banco

- Función `banecoWebhook` (`onRequest`), con reescritura de hosting `/api/qrsimple/notifyPaymentQR` → `banecoWebhook` para dar al banco una URL estable del dominio.
- Valida `Authorization: Bearer <webhookToken>` con comparación de tiempo constante; si falla → 401.
- `parseNotification` toma `payment.qrId` → `baneco_<qrId>`. Luego `confirmPayment` con el proveedor de la orden (consulta `statusQR`).
- Responde siempre 200 `{ responseCode: 0, message: '' }` cuando el aviso es auténtico y está bien formado (aunque el resultado sea `noop`/`ignored`), para que el banco no reintente en vano; 400 `{ responseCode: 1, message }` si el cuerpo no sirve.

### D4. Anular el QR

`expireAppointment`/`expireOverdue` y `releaseHold` devuelven el `orderId` y proveedor de lo que vencieron o liberaron; después de la transacción se llama `cancelOrder` sin bloquear la respuesta (errores solo al log). Si el pago entra igual, la conciliación o el aviso lo marcan como pago tardío.

### D5. Conciliación

`reconcileBankPayments` (cada 5 min) busca `payments` con `provider == 'baneco'`, `status in ['pending','expired']` y `createdAt` de las últimas 24 h (índice compuesto), y llama a `confirmPayment` en cada una. Es idempotente.

### D6. Configuración

- Secreto `BANECO_CONFIG` (JSON: `userName`, `password`, `aesKey`, `accountCredit`, `webhookToken`), declarado con `defineSecret` en `createBooking`, `expireHolds`, `releaseHold`, `banecoWebhook` y `reconcileBankPayments`. La contraseña y la cuenta se cifran al usarse.
- `BANECO_API_URL` en `functions/.env.<proyecto>`: certificación en dev. `AUTO_PAYMENT_PROVIDER=baneco` en dev cuando el secreto esté cargado.
- Si falta la URL o el secreto, `providerFor('baneco')` falla con un mensaje claro; `createBooking` ya convierte eso en "No pudimos generar el cobro" y libera el horario.

## Risks / Trade-offs

- **Deploy a prod:** al declarar el secreto, `deploy:prod` falla si `BANECO_CONFIG` no existe en prod. Se crea antes (con `{}` mientras prod no use el banco). Es una acción en prod: la hace el responsable o el agente solo con su pedido explícito.
- La imagen del QR (base64) agranda el documento de la cita mientras se paga; es menor al límite de Firestore y se lee una vez.
- Los pagos en certificación dependen del personal del banco (correo con la imagen).
