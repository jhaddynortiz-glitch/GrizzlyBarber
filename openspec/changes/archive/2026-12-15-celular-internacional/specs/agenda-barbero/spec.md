## MODIFIED Requirements

### Requirement: Registro de walk-in
The barber SHALL be able to register a walk-in client in a free block of today that has not ended, with name, phone (with country code, Bolivia +591 by default) and one of the services they offer; no deposit is charged. The server SHALL validate the phone with the same rule as the client profile, store it in E.164, create the appointment and link it to a registered client when the phone matches.

#### Scenario: Registrar walk-in
- **WHEN** el barbero registra un walk-in en un bloque libre
- **THEN** el sistema MUST crear la cita con `source: 'walk_in'` y `depositStatus: 'waived'`
- **AND** el bloque MUST dejar de estar disponible para reservas

#### Scenario: Bloque ocupado mientras registra
- **WHEN** un cliente reserva ese bloque antes de que el barbero confirme el walk-in
- **THEN** el sistema MUST rechazar el walk-in y avisar al barbero

#### Scenario: Cliente registrado
- **WHEN** el celular del walk-in coincide con el de un cliente registrado
- **THEN** la cita MUST asociarse a ese cliente y, al completarse, MUST sumar un sello a su tarjeta

#### Scenario: Bloque no permitido
- **WHEN** el barbero intenta registrar un walk-in en otro día, en un bloque que ya terminó, fuera de su turno o en un día inactivo
- **THEN** el servidor MUST rechazarlo

#### Scenario: Celular inválido en el servidor
- **WHEN** llega al servidor un walk-in con un celular que no cumple la regla de "Celular con código de país"
- **THEN** el servidor MUST rechazarlo sin crear la cita
