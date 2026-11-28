## ADDED Requirements

### Requirement: Paso 2 — Selección del barbero
Step 2 SHALL list only the active barbers that offer the chosen service, with photo, name, rating, specialties, shift, and their own price and duration for that service, allowing exactly one selection.

#### Scenario: Barberos del servicio
- **WHEN** el cliente llega al paso 2 con un servicio elegido
- **THEN** el sistema MUST listar solo los barberos activos que ofrecen ese servicio
- **AND** cada barbero MUST mostrar su precio y duración para ese servicio

#### Scenario: Elegir un barbero
- **WHEN** el cliente toca un barbero
- **THEN** ese barbero MUST quedar seleccionado y cualquier otro deseleccionado
- **AND** "Continuar" MUST habilitarse y llevar al paso 3

#### Scenario: Barbero elegido desde el Inicio
- **WHEN** el cliente eligió un barbero en el Inicio y ese barbero ofrece el servicio
- **THEN** el paso 2 MUST mostrarlo seleccionado

#### Scenario: Cambiar de barbero
- **WHEN** el cliente cambia de barbero
- **THEN** el sistema MUST descartar el día y la hora elegidos

#### Scenario: Sin servicio elegido
- **WHEN** el cliente abre el paso 2 sin un servicio elegido o con uno que ya no está disponible
- **THEN** el sistema MUST llevarlo al paso 1

#### Scenario: Barbero sin valoraciones
- **WHEN** un barbero aún no tiene valoraciones
- **THEN** el sistema MUST NOT mostrar su rating
