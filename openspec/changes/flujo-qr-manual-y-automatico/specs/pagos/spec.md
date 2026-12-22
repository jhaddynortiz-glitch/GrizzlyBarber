## ADDED Requirements

### Requirement: Modo de verificación del pago QR
The deposit SHALL be verified in the mode set in `business_config/shop.qrVerificationMode`: `manual` (default when missing) keeps the static BNB QR verified by the barber; `auto` charges a per-booking QR from the server's automatic provider and confirms through its notification. The mode MUST be read when each booking is created and MUST NOT change appointments already created.

#### Scenario: Reserva en modo Manual
- **WHEN** el modo es `manual` o no está definido y el cliente llega al paso 4
- **THEN** el cobro MUST usar el QR estático del BNB y seguir "Pago con QR estático y verificación del barbero"

#### Scenario: Reserva en modo Automático
- **WHEN** el modo es `auto` y el cliente llega al paso 4
- **THEN** el servidor MUST generar un QR propio de la cita con el proveedor automático
- **AND** la cita MUST confirmarse solo por la notificación verificada del proveedor, sin "Ya pagué" ni verificación del barbero

#### Scenario: Cambio de modo con citas en curso
- **WHEN** el admin cambia el modo mientras hay citas `awaiting_payment` o `payment_review`
- **THEN** esas citas MUST terminar con el proveedor con el que se crearon

#### Scenario: Automático sin proveedor disponible
- **WHEN** el modo quedó en `auto` pero el proyecto no tiene proveedor automático configurado
- **THEN** las reservas nuevas MUST cobrarse en modo Manual

## MODIFIED Requirements

### Requirement: Abstracción del proveedor de pago
Payment logic SHALL depend on a `PaymentProvider` interface (create order, get status, refund) so that the payment method can be replaced without changing the booking flow. The provider SHALL be chosen per booking from the verification mode, and its name MUST be stored with the appointment and the payment so that notifications, simulations and the step 4 screen use the provider the booking was created with.

#### Scenario: Cambio de proveedor
- **WHEN** en el futuro se reemplaza el QR estático o el proveedor simulado por una pasarela externa
- **THEN** el flujo de reserva y las pantallas NO SHALL requerir cambios

#### Scenario: Proveedor guardado en la cita
- **WHEN** el servidor crea el cobro de una reserva
- **THEN** MUST guardar el nombre del proveedor en `appointments.payment.provider` y en `payments/{orderId}.provider`

### Requirement: Confirmación por notificación del proveedor
Payments of a provider with notifications SHALL be confirmed only through the provider notification (webhook) received by a Cloud Function, verified for authenticity and processed idempotently. Authenticity SHALL be verified by querying the order status from the provider, never by trusting the notification body alone. With the static QR there is no notification: confirmation follows "Pago con QR estático y verificación del barbero".

#### Scenario: Notificación válida dentro del plazo
- **WHEN** llega una notificación auténtica de pago de una orden vigente
- **THEN** el servidor MUST marcar el pago como `paid` y la cita como `confirmed`

#### Scenario: Notificación duplicada
- **WHEN** la misma notificación llega más de una vez
- **THEN** el servidor MUST procesarla una sola vez

#### Scenario: Pago fuera de plazo
- **WHEN** llega una notificación de pago de una cita ya `expired`
- **THEN** el servidor MUST registrar el pago como `late`, poner la cita con `depositStatus: 'refund_pending'` y NO SHALL confirmar la cita

#### Scenario: Notificación falsa
- **WHEN** llega una notificación de una orden que el proveedor no reporta como pagada
- **THEN** el servidor MUST ignorarla y NO SHALL modificar la cita
