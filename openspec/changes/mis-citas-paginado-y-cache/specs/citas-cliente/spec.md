## ADDED Requirements

### Requirement: Historial de Mis Citas paginado
The Completed and Cancelled tabs SHALL read the client's appointments in pages of 10, from the most recent appointment date to the oldest, with a "Ver más" button while more remain. These tabs SHALL NOT keep a real-time listener; only the Upcoming tab listens in real time.

#### Scenario: Primera página
- **WHEN** el cliente abre la pestaña "Completadas" o "Canceladas"
- **THEN** el sistema MUST mostrar las 10 citas más recientes de esa pestaña
- **AND** MUST mostrar "Ver más" si hay más citas

#### Scenario: Ver más
- **WHEN** el cliente pulsa "Ver más"
- **THEN** el sistema MUST agregar al final las 10 citas siguientes, sin repetir ni saltear ninguna

#### Scenario: Fin del historial
- **WHEN** ya se mostraron todas las citas de la pestaña
- **THEN** el sistema MUST NOT mostrar "Ver más"

#### Scenario: Error al cargar más
- **WHEN** falla la lectura de la página siguiente
- **THEN** el sistema MUST conservar las citas ya mostradas y mostrar un aviso con la opción de reintentar

#### Scenario: Valoración desde el historial
- **WHEN** el cliente valora una cita de "Completadas"
- **THEN** esa cita MUST mostrar su valoración sin volver a cargar la lista
