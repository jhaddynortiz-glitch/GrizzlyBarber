## MODIFIED Requirements

### Requirement: Visualización pública del catálogo
The system SHALL show active services and active barbers to visitors and signed-in clients, including the price range across barbers, category, "What's included" items, featured `TOP` badge and an image for each service and barber when available.

#### Scenario: Lista de servicios
- **WHEN** el cliente abre el paso 1 de la reserva o la carta de servicios del Inicio
- **THEN** el sistema MUST mostrar solo los servicios activos que al menos un barbero activo ofrece
- **AND** MUST mostrar el precio "desde" (el menor entre los barberos), la categoría, la insignia `TOP` si está destacado y los ítems de "¿Qué incluye?" cuando existan

#### Scenario: Barberos por servicio
- **WHEN** el cliente eligió un servicio
- **THEN** el sistema MUST listar solo los barberos activos que lo ofrecen, con su precio, duración, rating y especialidades

#### Scenario: Visitante sin sesión
- **WHEN** un visitante sin sesión abre el Inicio
- **THEN** el sistema MUST mostrar la carta de servicios y el carrusel de barberos
- **AND** al pulsar "Sumar", "Elegir" o "Agenda tu cita" MUST llevarlo al login y, al ingresar, a la reserva

#### Scenario: Servicio o barbero sin imagen
- **WHEN** un servicio o barbero no tiene imagen
- **THEN** el sistema MUST mostrar un ícono de reemplazo sin romper la tarjeta

#### Scenario: Error al cargar el catálogo
- **WHEN** falla la lectura de servicios o barberos
- **THEN** el Inicio MUST mostrar un mensaje con la opción "Reintentar" y el resto de la pantalla MUST seguir visible
