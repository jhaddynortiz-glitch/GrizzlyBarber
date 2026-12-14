## ADDED Requirements

### Requirement: Día extra en un día de descanso

A barber's rest days SHALL stay closed by default, and the barber MUST be able to enable a specific rest date within the booking window with its own hours, affecting only that date; every screen and server validation MUST use those hours for that date.

#### Scenario: Reemplazo en un día de descanso
- **WHEN** Marco descansa los martes y habilita el martes 1 de 10:00 a 18:00
- **THEN** el paso 3, su agenda y su perfil muestran ese martes bloques de 10:00 a 17:00
- **AND** el martes siguiente sigue siendo de descanso

#### Scenario: Desactivar con citas
- **WHEN** el barbero desactiva un día extra que tiene citas confirmadas
- **THEN** se le avisa que las citas no se cancelan y debe atenderlas

#### Scenario: Día que ya trabaja
- **WHEN** se intenta habilitar como día extra una fecha que ya trabaja según su horario
- **THEN** el servidor lo rechaza
