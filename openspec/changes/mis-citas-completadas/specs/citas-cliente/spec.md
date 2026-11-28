## MODIFIED Requirements

### Requirement: Valoración del servicio
The client SHALL be able to rate each completed appointment once, with 1 to 5 stars, optional highlight chips from a fixed list and an optional comment of up to 300 characters. The rating SHALL be stored by the server, which recalculates the barber's average rating and rating count.

#### Scenario: Valorar
- **WHEN** el cliente envía una valoración de una cita completada
- **THEN** el sistema MUST guardarla en la cita y recalcular el rating promedio del barbero en el servidor

#### Scenario: Valoración repetida
- **WHEN** el cliente intenta valorar de nuevo una cita ya valorada
- **THEN** el sistema MUST rechazarlo

#### Scenario: Cita no completada
- **WHEN** el cliente intenta valorar una cita que no está `completed`
- **THEN** el sistema MUST rechazarlo

#### Scenario: Estrellas obligatorias
- **WHEN** el cliente intenta enviar sin elegir estrellas
- **THEN** el sistema MUST impedirlo

#### Scenario: Cita ajena
- **WHEN** un usuario intenta valorar una cita que no es suya
- **THEN** el servidor MUST rechazarlo

#### Scenario: Datos inválidos
- **WHEN** la valoración trae estrellas fuera de 1–5, opciones fuera de la lista o un comentario de más de 300 caracteres
- **THEN** el servidor MUST rechazarla sin guardar nada

## ADDED Requirements

### Requirement: Mis Citas · Completadas
The Completed tab SHALL list the client's completed appointments from most recent to oldest, each with service, barber, date and time, total paid, and either its rating or a "Valorar corte" action.

#### Scenario: Cita sin valorar
- **WHEN** una cita completada no tiene valoración
- **THEN** el sistema MUST mostrar "Valorar corte"

#### Scenario: Cita valorada
- **WHEN** una cita completada ya fue valorada
- **THEN** el sistema MUST mostrar sus estrellas, lo destacado y el comentario, sin "Valorar corte"
