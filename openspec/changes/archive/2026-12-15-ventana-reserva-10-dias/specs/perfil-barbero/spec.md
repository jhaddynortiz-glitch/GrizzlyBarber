## MODIFIED Requirements

### Requirement: Disponibilidad en el perfil
The barber profile SHALL show today and the next 9 days with their free slots and the hour blocks of the selected day, and let the barber mark a whole day as inactive or block and unblock individual free hours.

#### Scenario: Día inactivo
- **WHEN** el barbero activa "Inactivo todo el día" en un día
- **THEN** los clientes MUST NOT poder reservar ese día
- **AND** si el día tiene citas confirmadas, el sistema MUST avisarle y conservarlas

#### Scenario: Bloquear una hora
- **WHEN** el barbero elige un bloque disponible y pulsa "Bloquear hora"
- **THEN** ese bloque MUST mostrarse "Inactivo" y dejar de ofrecerse a los clientes

#### Scenario: Bloque con cita o en pago
- **WHEN** el barbero intenta bloquear un bloque que ya tiene una cita o está retenido para pago
- **THEN** el sistema MUST rechazarlo sin tocar la cita

#### Scenario: Desbloquear
- **WHEN** el barbero elige un bloque inactivo y pulsa "Desbloquear hora"
- **THEN** el bloque MUST volver a estar disponible
