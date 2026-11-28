## ADDED Requirements

### Requirement: Horario de atención por barbero

Each barber SHALL have their own working hours (start and end on the hour, same every working day); bookable 1-hour blocks MUST run from the start hour up to one hour before the end, and every screen and server validation MUST use these hours.

#### Scenario: Barbero de 9:00 a 19:00
- **WHEN** un barbero tiene horario de 9:00 a 19:00
- **THEN** el paso 3, su agenda y su perfil muestran bloques de 9:00 a 18:00
- **AND** las tarjetas del barbero muestran "9:00 – 19:00"

#### Scenario: Fuera del horario
- **WHEN** se intenta reservar, registrar un walk-in o bloquear una hora fuera del horario del barbero
- **THEN** el servidor lo rechaza
