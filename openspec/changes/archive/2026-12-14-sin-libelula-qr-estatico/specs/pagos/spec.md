## MODIFIED Requirements

### Requirement: Abstracción del proveedor de pago
Payment logic SHALL depend on a `PaymentProvider` interface (create order, get status, refund) so that the payment method can be replaced without changing the booking flow. The current method is the shop's static BNB QR; no external gateway is integrated.

#### Scenario: Cambio de proveedor
- **WHEN** en el futuro se reemplaza el QR estático o el proveedor simulado por una pasarela externa
- **THEN** el flujo de reserva y las pantallas NO SHALL requerir cambios

### Requirement: Confirmación por notificación del proveedor
If a payment gateway with notifications is used, its payments SHALL be confirmed only through the provider notification (webhook) received by a Cloud Function, verified for authenticity and processed idempotently. Authenticity SHALL be verified by querying the order status from the provider, never by trusting the notification body alone. With the static QR (current method) there is no notification: confirmation follows "Pago con QR estático y verificación del barbero".

#### Scenario: Notificación válida dentro del plazo
- **WHEN** llega una notificación auténtica de pago de una orden vigente
- **THEN** el servidor MUST marcar el pago como `paid` y la cita como `confirmed`

#### Scenario: Notificación duplicada
- **WHEN** la misma notificación llega más de una vez
- **THEN** el servidor MUST procesarla una sola vez

#### Scenario: Pago fuera de plazo
- **WHEN** llega una notificación de pago de una cita ya `expired`
- **THEN** el servidor MUST registrar el pago como `late` para devolución manual y NO SHALL confirmar la cita

#### Scenario: Notificación falsa
- **WHEN** llega una notificación de una orden que el proveedor no reporta como pagada
- **THEN** el servidor MUST ignorarla y NO SHALL modificar la cita

### Requirement: Devoluciones
When a deposit must be refunded (cancellation more than 2 hours before, or a late payment), the system SHALL mark it `refund_pending` until the refund is executed. For cancellations, the appointment `depositStatus` SHALL also be `refund_pending`. How the shop executes the refund is pending a decision by the owner (`docs/producto.md` §11).

#### Scenario: Devolución pendiente
- **WHEN** una cita se cancela con más de 2 horas de anticipación
- **THEN** el pago MUST pasar a `refund_pending`
- **AND** el mecanismo de devolución MUST definirse por el responsable antes de automatizarlo

#### Scenario: Adelanto perdido
- **WHEN** una cita se cancela con 2 horas o menos de anticipación
- **THEN** el pago MUST pasar a `forfeited` y NO SHALL devolverse

### Requirement: Proveedor simulado
For testing, the system SHALL offer a `MockPaymentProvider` available only outside production.

#### Scenario: Simular pago en desarrollo
- **WHEN** un desarrollador usa la acción "Simular pago recibido" o "Simular vencimiento"
- **THEN** el sistema MUST producir el mismo efecto que la confirmación o el vencimiento reales

#### Scenario: Producción
- **WHEN** la app corre en producción
- **THEN** el proveedor simulado y sus acciones MUST estar deshabilitados

#### Scenario: Simular una cita ajena
- **WHEN** un usuario intenta simular el pago de una cita que no es suya
- **THEN** el servidor MUST rechazar la acción
