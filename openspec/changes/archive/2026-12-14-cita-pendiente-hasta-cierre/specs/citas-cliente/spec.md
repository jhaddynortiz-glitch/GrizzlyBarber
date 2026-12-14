## ADDED Requirements

### Requirement: Cita pendiente hasta su cierre

A confirmed appointment SHALL stay in the client's "Próximas" tab until the barber completes or cancels it, even after its time has passed; the client MUST NOT be offered to cancel once the start time is reached.

#### Scenario: Cita cuya hora ya pasó
- **WHEN** termina la duración de una cita confirmada y el barbero aún no la cierra
- **THEN** la cita sigue en "Próximas" con el estado "Esperando cierre del barbero"

#### Scenario: Llega la hora de la cita
- **WHEN** se alcanza la hora de inicio de la cita
- **THEN** desaparece el botón "Cancelar cita" y se muestra que el barbero la cerrará

#### Scenario: El barbero la cierra
- **WHEN** el barbero finaliza o cancela la cita
- **THEN** sale de "Próximas" y aparece en "Completadas" o "Canceladas"
