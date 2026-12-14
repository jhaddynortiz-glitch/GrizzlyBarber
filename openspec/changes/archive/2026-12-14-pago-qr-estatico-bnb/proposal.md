# Proposal: pago-qr-estatico-bnb

> Tarjeta de Trello: [`[pagos] pago-qr-estatico-bnb`](https://trello.com/c/MWiw6oQn) · Fuente: "Especificaciones Web - Grizzly Barber" (2026-11-30), §6

## Why

La barbería cobra el adelanto con un **QR estático del BNB**. No usará Libélula. Sin un medio de pago real, producción no puede tomar reservas. Con un QR estático la app no se entera sola de que entró el dinero, así que **el barbero verifica el pago** (decisión del responsable).

## What Changes

- **Adelanto fijo de Bs 10** para cualquier servicio, en lugar del 20 %.
  - Se configura en `business_config/shop.depositAmount` y vale 10 si falta.
  - El saldo se sigue pagando en la barbería.
- **Paso 4 "Pago"** muestra:
  - La **imagen del QR del BNB**, con botón "Descargar QR".
  - Los datos de la cuenta: titular, número de cuenta, monto Bs 10 y concepto "RESERVA GRIZZLY BARBER".
  - Las instrucciones: "Paga desde tu app del banco y toca **Ya pagué**".
- **"Ya pagué":**
  - **Foto del comprobante** (opcional; captura o foto, hasta 5 MB) guardada en Firebase Storage.
  - Campo opcional "N.º de operación o nombre de quien pagó", para que el barbero ubique el depósito.
  - La cita pasa a **"Por verificar"** y el horario queda ocupado: deja de correr el tiempo de 10 min para pagar.
- **El cliente** ve en Mis Citas → Próximas la cita con la etiqueta **"Pago por verificar"**. Cuando el barbero confirma, pasa a "Confirmada" en vivo.
- **El barbero** ve en Mi Agenda las citas **"Por verificar"** con el dato del pago y dos botones:
  - **Confirmar pago:** la cita queda confirmada, con código `#GB-` y el adelanto como pagado.
  - **Rechazar:** la cita se cancela como "Pago no verificado" y el horario se libera. El cliente la ve en "Canceladas".
- **Tiempo para pagar:** el cliente tiene **10 min** para tocar "Ya pagué". Si no lo hace, la retención vence y el horario se libera, como hoy.
- **Proveedor de pago `static_qr`:**
  - Pasa a ser el proveedor de dev y de producción.
  - Desaparecen los botones de "simular pago" y el QR generado.
  - El proveedor `mock` queda en el código, pero sin uso.

**Fuera de alcance:**
- Avisos por WhatsApp o push.
- Conciliación automática con el banco.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `pagos`: nuevo requisito "Pago con QR estático y verificación del barbero".

## Impact

- **Functions:**
  - `depositFor` pasa a monto fijo.
  - Proveedor `StaticQrProvider`.
  - Nuevas `reportPayment` (cliente) y `reviewPayment` (barbero).
  - `HOLD_MINUTES` pasa a 15 (luego 10 en `retencion-pago-10-min`).
  - Estado nuevo `payment_review`.
  - Se quitan `paymentWebhook`, `simulatePayment` y `simulateExpiry` del deploy.
- **Frontend:**
  - Tipos y `toAppointment`.
  - `PaymentStepPage` con QR y "Ya pagué".
  - `ConfirmedPage` y Mis Citas con el estado "Por verificar".
  - Agenda con la tarjeta "Por verificar" y los botones Confirmar / Rechazar.
- **Datos:**
  - Imagen `public/images/payments/qr-bnb.png`.
  - `shop.paymentAccount` (banco, titular, cuenta, concepto, vigencia) y `depositAmount` en el seed.
- **Storage:** `storage.rules` (el cliente sube su comprobante; lo leen él y el barbero de la cita) y `storage` en `firebase.json`.
- **Config:** `PAYMENT_PROVIDER=static_qr` y `VITE_PAYMENT_PROVIDER=static_qr` en dev y prod.
- **Deploy:** `seed` / `seed:prod`, Functions y hosting en los dos entornos.
