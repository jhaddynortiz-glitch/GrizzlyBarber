# Delta Specification: `catalogo` (`foto-al-crear-servicio`)

## ADDED Requirements

### Requirement: Subida de imagen de servicio por barberos y validación en `createService`
Firebase Storage rules for `/services/{serviceId}/{fileName}` SHALL allow users with `role == 'barber'` (in addition to `admin: true`) to create or update image files smaller than 5 MB, while keeping deletion restricted to `admin: true`. The `createService` server function SHALL validate an optional `imageUrl` (HTTPS URL) and persist it on `services/{id}`.

#### Scenario: Barbero sube imagen a Storage
- **WHEN** un usuario autenticado con `role == 'barber'` sube una imagen menor a 5 MB a `/services/{serviceId}/{fileName}`
- **THEN** Storage MUST permitir la escritura
- **AND** si un cliente sin rol `barber` ni `admin` intenta subir o si el barbero intenta borrar, Storage MUST rechazar la operación

#### Scenario: Validación de `imageUrl` en `createService`
- **WHEN** `createService` recibe un `imageUrl` que no es una URL HTTPS válida
- **THEN** el servidor MUST rechazar la petición sin crear el servicio
