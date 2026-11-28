## ADDED Requirements

### Requirement: Bloqueos recurrentes de horas

The barber SHALL be able to block one or more hours of their shift with a reason (e.g. "Almuerzo") on chosen weekdays, repeating every week; blocked hours MUST NOT be offered to clients or accept walk-ins, and existing confirmed appointments MUST be kept.

#### Scenario: Guardar un bloqueo
- **WHEN** el barbero elige el motivo "Almuerzo", lunes a viernes y las 13:00, y guarda
- **THEN** las 13:00 de esos días aparecen OCUPADO en el paso 3 de la reserva
- **AND** la agenda muestra "Bloqueado · Almuerzo" en esos bloques

#### Scenario: Reserva o walk-in en una hora bloqueada
- **WHEN** se intenta reservar o registrar un walk-in en una hora bloqueada por un motivo
- **THEN** el servidor lo rechaza

#### Scenario: Citas existentes
- **WHEN** el bloqueo cubre horas con citas confirmadas futuras
- **THEN** las citas se mantienen y la app avisa cuántas son

#### Scenario: Sin cruces entre motivos
- **WHEN** el barbero intenta bloquear para "Médico" una hora que ya usa "Almuerzo" el mismo día de la semana
- **THEN** la hora aparece OCUPADO en la hoja y el servidor rechaza el cruce

#### Scenario: Eliminar un bloqueo
- **WHEN** el barbero desmarca todas las horas de un motivo y guarda
- **THEN** el motivo se elimina y esas horas vuelven a estar disponibles
