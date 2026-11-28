## MODIFIED Requirements

### Requirement: Creación de la orden de pago en el servidor
Payment orders SHALL be created by a Cloud Function that computes the amount from the stored appointment; the client MUST NOT send the amount. The same function SHALL create the appointment and hold its block.

#### Scenario: Crear orden
- **WHEN** el cliente llega al paso 4 con una cita `awaiting_payment`
- **THEN** el servidor MUST crear la orden por el 20% del precio guardado en la cita y registrar un documento en `payments`
- **AND** MUST devolver al cliente solo el QR, el monto y la fecha límite

#### Scenario: Monto manipulado
- **WHEN** una solicitud del cliente incluye un monto distinto
- **THEN** el servidor MUST ignorarlo y usar el monto calculado

#### Scenario: Redondeo del adelanto
- **WHEN** el 20% del precio no es un monto entero en bolivianos
- **THEN** el servidor MUST redondearlo a 2 decimales

### Requirement: Confirmación por notificación del proveedor
Payments SHALL be confirmed only through the provider notification (webhook) received by a Cloud Function, verified for authenticity and processed idempotently. Authenticity SHALL be verified by querying the order status from the provider, never by trusting the notification body alone.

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

### Requirement: Proveedor simulado
While no Libélula account exists, the system SHALL use a `MockPaymentProvider` available only outside production.

#### Scenario: Simular pago en desarrollo
- **WHEN** un desarrollador usa la acción "Simular pago recibido" o "Simular vencimiento"
- **THEN** el sistema MUST producir el mismo efecto que la notificación real

#### Scenario: Producción
- **WHEN** la app corre en producción
- **THEN** el proveedor simulado y sus acciones MUST estar deshabilitados

#### Scenario: Simular una cita ajena
- **WHEN** un usuario intenta simular el pago de una cita que no es suya
- **THEN** el servidor MUST rechazar la acción
