## ADDED Requirements

### Requirement: Cita liberada por el cliente
An appointment the client released by leaving the payment step SHALL appear in the Cancelled tab as "Liberada por ti", without deposit charge.

#### Scenario: Cita liberada en Canceladas
- **WHEN** el cliente abre la pestaña "Canceladas" y tiene una cita que liberó al salir del paso 4
- **THEN** el sistema MUST mostrarla con el estado "Liberada por ti" y "Sin cobro"
- **AND** MUST NOT mostrar la anticipación de la cancelación
