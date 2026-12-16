## ADDED Requirements

### Requirement: Creación de servicios por el barbero
A barber SHALL be able to create a new service in the base catalog through a server function that validates the data (name, short description, price > 0, and duration 30–60 minutes), enforces unique names, creates the creator's active offering and initializes the offering as inactive (`active: false`) for all other barbers in the same transaction. The app MUST NOT write `services` directly.

#### Scenario: Servicio creado por un barbero
- **WHEN** un barbero con sesión crea un servicio válido
- **THEN** el servidor MUST crear `services/{id}` activo, con el precio y la duración ingresados como sugeridos, sin destacar y al final del orden de la carta
- **AND** MUST dejar el servicio activo en `offerings` del barbero creador y desactivado (`active: false`) en los demás barberos para que lo vean en "Mis servicios" y decidan si activarlo

#### Scenario: Nombres únicos
- **WHEN** el nombre del servicio nuevo coincide con uno existente, comparando sin mayúsculas, sin tildes y sin espacios
- **THEN** el servidor MUST rechazar la creación y NO SHALL modificar el catálogo ni la oferta

#### Scenario: Solo barberos
- **WHEN** alguien sin el rol de barbero intenta crear un servicio
- **THEN** el servidor MUST rechazarlo

#### Scenario: Escritura directa desde la app
- **WHEN** la app intenta escribir en `services` directamente
- **THEN** Firestore MUST rechazar la escritura
