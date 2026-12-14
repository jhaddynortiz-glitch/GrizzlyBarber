## MODIFIED Requirements

### Requirement: Cobro y cierre de la cita
The barber SHALL close an attended appointment by recording the balance payment method ("QR / Banco" or "Pagar en caja"); the appointment then becomes `completed`. Only the assigned barber can close it, and only once its start time has arrived.

#### Scenario: Cobrar saldo
- **WHEN** el barbero confirma el cobro indicando el método de pago
- **THEN** la cita MUST pasar a `completed` con `balancePaymentMethod` registrado
- **AND** el saldo mostrado MUST ser el precio de la cita menos el adelanto pagado

#### Scenario: Cliente no se presentó
- **WHEN** el barbero marca la cita como "no se presentó"
- **THEN** la cita MUST pasar a `no_show` y el adelanto MUST quedar `forfeited`

#### Scenario: Antes de la hora
- **WHEN** el barbero intenta cobrar o marcar inasistencia antes de la hora de inicio
- **THEN** el sistema MUST impedirlo e indicar desde qué hora estará disponible

#### Scenario: Cita de otro barbero
- **WHEN** un barbero intenta cerrar una cita que no es suya
- **THEN** el servidor MUST rechazarlo

#### Scenario: Cita no confirmada
- **WHEN** el barbero intenta cerrar una cita que no está `confirmed`
- **THEN** el servidor MUST rechazarlo sin modificarla
