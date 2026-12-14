## ADDED Requirements

### Requirement: Próximo turno en Inicio solo con turno confirmado

The home screen SHALL show the "Tu Próximo Turno Confirmado" section only when the signed-in client has a confirmed appointment; otherwise the whole section MUST be hidden.

#### Scenario: Cliente con turno
- **WHEN** el cliente tiene un turno confirmado
- **THEN** Inicio muestra la sección con los datos del turno

#### Scenario: Cliente sin turno
- **WHEN** el cliente no tiene turnos confirmados
- **THEN** la sección no aparece, ni su título ni un estado vacío
