## MODIFIED Requirements

### Requirement: Creación de la orden de pago en el servidor
Payment orders SHALL be created by a Cloud Function that computes the amount from the shop's fixed deposit (Bs 10 by default) and the stored appointment; the client MUST NOT send the amount. The same function SHALL create the appointment and hold its block.

#### Scenario: Crear orden
- **WHEN** el cliente llega al paso 4 con una cita `awaiting_payment`
- **THEN** el servidor MUST crear la orden por el adelanto fijo de la barbería (sin superar el precio guardado en la cita) y registrar un documento en `payments`
- **AND** MUST devolver al cliente solo el QR, el monto y la fecha límite

#### Scenario: Monto manipulado
- **WHEN** una solicitud del cliente incluye un monto distinto
- **THEN** el servidor MUST ignorarlo y usar el monto calculado

#### Scenario: Redondeo del adelanto
- **WHEN** el adelanto configurado o el precio que lo limita no es un monto entero en bolivianos
- **THEN** el servidor MUST redondearlo a 2 decimales
