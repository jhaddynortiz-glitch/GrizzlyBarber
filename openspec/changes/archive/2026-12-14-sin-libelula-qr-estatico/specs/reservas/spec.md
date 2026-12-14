## MODIFIED Requirements

### Requirement: Adelanto fijo
The deposit SHALL be a fixed amount configured by the shop (Bs 10 by default), calculated server-side and never greater than the appointment price. The client's own action MUST NOT confirm the appointment: confirmation MUST come from the barber's verification of the static QR payment, or from an authenticated provider notification if a gateway with notifications is used.

#### Scenario: Monto del adelanto
- **WHEN** el servidor crea la cita
- **THEN** el adelanto MUST ser el monto fijo configurado por la barbería, o Bs 10 si no hay uno válido
- **AND** MUST NOT depender del precio del servicio, salvo que el precio sea menor: en ese caso el adelanto MUST ser igual al precio

#### Scenario: Pago confirmado
- **WHEN** el barbero confirma el pago informado por el cliente (o, con una pasarela con notificaciones, el proveedor notifica el pago dentro del plazo)
- **THEN** la cita MUST pasar a `confirmed`, con `depositStatus: 'paid'` y un código `#GB-XXXXX`
- **AND** el cliente MUST ver el pase de turno

#### Scenario: El cliente pulsa "Ya realicé la transferencia"
- **WHEN** el cliente informa que pagó ("Ya pagué" con el QR estático, o "Ya realicé la transferencia" con el proveedor simulado)
- **THEN** el sistema MUST mostrar que el pago está en verificación y NO SHALL confirmar la cita por esa acción

#### Scenario: Proveedor simulado en desarrollo
- **WHEN** la app corre con el proveedor simulado
- **THEN** MUST existir una forma de simular "pago recibido" y "pago vencido" que no esté disponible en producción
