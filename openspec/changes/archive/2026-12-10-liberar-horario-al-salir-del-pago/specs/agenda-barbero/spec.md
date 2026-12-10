## ADDED Requirements

### Requirement: Citas liberadas fuera de la agenda
Appointments released by the client before paying SHALL NOT appear in the barber's schedule, and their block SHALL show as free.

#### Scenario: Cliente libera el horario
- **WHEN** un cliente libera su cita al salir del paso 4
- **THEN** la agenda del barbero MUST NOT mostrar esa cita en ninguna pestaña ni en los contadores
- **AND** el bloque MUST mostrarse libre
