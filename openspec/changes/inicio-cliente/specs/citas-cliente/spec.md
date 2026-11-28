## MODIFIED Requirements

### Requirement: Próximo turno en el Inicio
The client home SHALL show the next confirmed appointment, if any, only to signed-in clients.

#### Scenario: Cliente con turno
- **WHEN** el cliente tiene una cita confirmada futura
- **THEN** el Inicio MUST mostrar la tarjeta "Tu próximo turno confirmado" con servicio, barbero, fecha, hora y precio
- **AND** "Ver detalles" MUST llevar a Mis Citas

#### Scenario: Cliente sin turno
- **WHEN** el cliente no tiene citas confirmadas futuras
- **THEN** el Inicio MUST mostrar un estado vacío con acceso a "Reservar"

#### Scenario: Turno ya pasado
- **WHEN** la hora de fin de una cita confirmada ya pasó
- **THEN** esa cita MUST NOT mostrarse como próximo turno

#### Scenario: Visitante
- **WHEN** no hay sesión
- **THEN** el Inicio MUST NOT mostrar la tarjeta de próximo turno
