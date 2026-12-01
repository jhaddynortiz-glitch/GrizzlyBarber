## ADDED Requirements

### Requirement: Reseñas públicas

When a client rates a completed appointment, the system SHALL publish a review with the stars, highlights, comment, barber, service and an abbreviated client name, and MUST NOT expose the client's full name, phone or email; reviews MUST be readable by anyone, and only the server can write them.

#### Scenario: Reseñas en el Inicio
- **WHEN** un visitante abre el Inicio y existen reseñas
- **THEN** ve el promedio general y las 6 reseñas más recientes con el nombre abreviado del cliente

#### Scenario: Reseñas de un barbero en el paso 2
- **WHEN** el cliente toca "Ver reseñas" de un barbero en el paso 2
- **THEN** ve las 10 reseñas más recientes de ese barbero

#### Scenario: Sin reseñas
- **WHEN** todavía no hay reseñas
- **THEN** el Inicio no muestra la sección
