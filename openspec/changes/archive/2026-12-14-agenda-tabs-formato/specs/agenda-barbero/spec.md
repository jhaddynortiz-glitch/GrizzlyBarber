## ADDED Requirements

### Requirement: Formato de las pestañas de la agenda

All agenda tabs (Todos, Pendientes, Finalizado, Cancelados) SHALL show each appointment with its start hour on the left, and "Todos" MUST include cancelled and no-show appointments at their hour.

#### Scenario: Canceladas en "Todos"
- **WHEN** el día tiene una cita cancelada a las 18:00
- **THEN** "Todos" muestra su tarjeta en la fila de las 18:00, además del estado del bloque

#### Scenario: Mismo formato
- **WHEN** el barbero abre Pendientes, Finalizado o Cancelados
- **THEN** cada cita aparece con su hora a la izquierda, igual que en "Todos"
