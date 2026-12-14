# Design: pago-qr-estatico-bnb

## D1 — Estados

```
awaiting_payment ──Ya pagué──► payment_review ──Confirmar──► confirmed
       │                              └────────Rechazar────► cancelled (reason "Pago no verificado")
       └── 10 min sin "Ya pagué" ──► expired
```

- `payment_review` ocupa el slot con `status: 'booked'` y `heldUntil: null`, sin vencimiento.
- La cita guarda `paymentReport = { reference, receiptPath, reportedAt }`.
- **Comprobante:** el cliente lo sube a `receipts/{uid}/{appointmentId}` (imagen, ≤ 5 MB) antes de llamar a `reportPayment`, que valida que la ruta sea la suya. Reglas de Storage:
  - **Escribe** solo el dueño de la carpeta.
  - **Leen** el dueño y el barbero de la cita (`firestore.get` de la cita para comparar `barberId`).

## D2 — Functions

- `depositFor(price, depositAmount = 10)` devuelve `min(depositAmount, price)`. `createBooking` lee `shop.depositAmount`.
- `StaticQrProvider`:
  - `createOrder` devuelve `{ orderId: 'qr_<appointmentId>', qrPayload: '' }`.
  - `getStatus` siempre responde `pending`, porque el banco no avisa.
- `reportPayment({ appointmentId, reference? })`:
  - Solo el cliente dueño, con la cita en `awaiting_payment` y dentro del plazo.
  - La cita pasa a `payment_review` y guarda `paymentReport`.
  - El slot pasa a `booked`.
  - `payments/{orderId}.status` pasa a `review`.
- `reviewPayment({ appointmentId, approve })`, solo el barbero de la cita y con la cita en `payment_review`:
  - **Aprobar:** la cita pasa a `confirmed`, con `depositStatus: 'paid'`, `code` y `confirmedAt`, y el pago queda `paid`.
  - **Rechazar:** la cita pasa a `cancelled`, con `depositStatus: 'rejected'` y `cancellation: { reason: 'Pago no verificado', by: 'barber' }`. Se borra el slot y el pago queda `rejected`.
- `expireOverdue` no toca `payment_review`.

## D3 — Cliente

- **Paso 4:**
  - Tarjeta con la imagen del QR (`/images/payments/qr-bnb.png`), los datos de `shop.paymentAccount` y el monto.
  - Botones "Descargar QR" (enlace `download`) y "Ya pagué" (abre un campo opcional y luego confirma).
  - Cuenta regresiva de los 10 min.
- **Después de "Ya pagué":** pantalla de turno con el estado "Pago en verificación". La misma `ConfirmedPage` muestra ese estado mientras la cita esté en `payment_review` y cambia en vivo a confirmada.
- **Mis Citas → Próximas:** incluye `payment_review` con la etiqueta "Pago por verificar" y sin botón "Cancelar".
- **Inicio:** muestra solo las confirmadas, como hoy.

## D4 — Barbero

- **Agenda:** `payment_review` cuenta como pendiente y ocupa su bloque. La tarjeta muestra la etiqueta "Por verificar", el dato informado, "Ver comprobante" (abre la foto) y los botones "Confirmar pago" y "Rechazar", con confirmación antes de rechazar.
- **Aviso arriba de la agenda:** "Tienes N pagos por verificar", si hay alguno en los 5 días.
