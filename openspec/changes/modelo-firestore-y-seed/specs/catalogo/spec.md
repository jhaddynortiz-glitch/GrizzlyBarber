# Spec Delta

## MODIFIED Requirements

### Requirement: Catálogo base de servicios
The system SHALL maintain a base catalog in `services` with name, description, category, suggested price, suggested duration (45–60 minutes), featured flag, display order and active flag, loaded by an idempotent seed script while there is no admin role.

#### Scenario: Carga inicial
- **WHEN** el responsable ejecuta el script de seed
- **THEN** el catálogo base y los barberos de ejemplo MUST quedar disponibles en `services` y `barbers`

#### Scenario: Seed repetido
- **WHEN** el script de seed se ejecuta más de una vez
- **THEN** MUST actualizar los documentos existentes por su identificador y NO SHALL crear duplicados
- **AND** NO SHALL borrar el vínculo de un barbero con su usuario (`userId`) ni sus métricas (rating, cortes realizados)

#### Scenario: Escritura desde la app
- **WHEN** un cliente o barbero intenta escribir en `services` o `barbers` desde la app
- **THEN** Firestore MUST rechazar la escritura

### Requirement: Oferta por barbero
Each barber SHALL define which base services they offer, with their own price (Bs) and duration between 45 and 60 minutes, stored in the barber document as `offerings` keyed by service id.

#### Scenario: Barbero edita precio y duración
- **WHEN** un barbero cambia el precio o la duración de un servicio que ofrece
- **THEN** el sistema MUST guardar el cambio en su oferta
- **AND** MUST rechazar duraciones menores a 45 o mayores a 60 minutos y precios menores o iguales a 0

#### Scenario: Barbero edita la oferta de otro
- **WHEN** un barbero intenta modificar la oferta de otro barbero
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Precio y duración del barbero
- **WHEN** se lee la oferta de un barbero para un servicio activo
- **THEN** el sistema MUST usar el precio y la duración del barbero, no los sugeridos del catálogo

#### Scenario: Datos inválidos en la oferta
- **WHEN** el seed recibe una oferta con duración fuera de 45–60 minutos o precio menor o igual a 0
- **THEN** el script MUST detenerse indicando el barbero y el servicio con el dato inválido, sin escribir nada
