# catalogo Specification

## Purpose
Catálogo base de servicios y oferta de cada barbero, con precio y duración propios. Fuente: `docs/producto.md` §6.2 y §8.

## Requirements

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

### Requirement: Precio congelado en la cita
A booking SHALL store a copy of the price and duration at booking time; later changes to an offering MUST NOT alter existing appointments.

#### Scenario: Cambio de precio con citas existentes
- **WHEN** un barbero cambia el precio de un servicio que tiene citas futuras
- **THEN** esas citas MUST conservar el precio con que se reservaron

### Requirement: Pilares de la experiencia en el Inicio

The home page SHALL show the shop's five experience pillars, in order and with the text from the specifications document: personalized attention, hygiene and personal care, music and ambience, Wi-Fi and comfort, and instant booking with QR pass.

#### Scenario: Visitante ve la propuesta de valor
- **WHEN** un visitante abre el Inicio
- **THEN** la sección "La experiencia Grizzly" muestra los 5 pilares con su título y su texto

### Requirement: Ubicación de la barbería en el Inicio

The home page SHALL show a "Nuestra ubicación" section, visible without a session, with a map, the shop name, city, address, opening hours and whether the shop is open today in Bolivia time, plus a button that opens Google Maps at the shop's location. All of this data MUST come from `business_config/shop`; none of it is hardcoded.

#### Scenario: Visitante ve la ubicación
- **WHEN** un visitante, con o sin sesión, abre el Inicio y `business_config/shop` tiene dirección
- **THEN** la sección "Nuestra ubicación" MUST mostrar el mapa, el nombre, la ciudad, la dirección y el horario de atención

#### Scenario: Abierto o cerrado hoy
- **WHEN** el horario de atención tiene horas para el día de hoy (hora de Bolivia)
- **THEN** la sección MUST mostrar "Abierto hoy"
- **AND** si hoy no tiene horario, MUST mostrar "Cerrado hoy"

#### Scenario: Cómo llegar
- **WHEN** el cliente pulsa "Cómo llegar en Google Maps"
- **THEN** el sistema MUST abrir Google Maps en una pestaña nueva con las coordenadas de la barbería
- **AND** si no hay coordenadas, MUST usar la dirección y la ciudad

#### Scenario: Sin horario de atención
- **WHEN** `business_config/shop` no tiene `openingHours`
- **THEN** la sección MUST mostrarse sin la línea de horario ni el estado

#### Scenario: Sin datos de la barbería
- **WHEN** `business_config/shop` no tiene dirección o su lectura falla
- **THEN** el Inicio MUST omitir la sección sin mostrar errores y el resto de la pantalla MUST seguir visible

#### Scenario: El mapa no carga
- **WHEN** el mapa embebido no carga
- **THEN** la dirección, el horario y el botón "Cómo llegar en Google Maps" MUST seguir visibles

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

### Requirement: Duración variable de servicios hasta 360 minutos
The system SHALL allow barbers and administrators to configure service base durations and barber offering durations between 30 and 360 minutes (with quick presets `30`, `60`, `120` min and custom numeric input in `OfferingSheet`, and stepper up to `360` min in `ServiceFormSheet`), and MUST copy the resulting duration and required blocks to new appointments without modifying existing ones.

#### Scenario: Configurar duración larga en OfferingSheet
- **WHEN** el barbero crea un servicio o edita su oferta en `/barbero/perfil` eligiendo `120 min` o ingresando una duración válida entre `30` y `360` minutos
- **THEN** `createService` y `setOffering` MUST aceptar la duración y mostrar en la hoja cuántos bloques de 1 hora ocupa (`Math.ceil(duration / 60)`)

#### Scenario: Rechazo de duración fuera de rango
- **WHEN** se envía una duración menor a `30` o mayor a `360` minutos (o no entera)
- **THEN** el servidor MUST rechazar la operación sin guardar

### Requirement: Subida de imagen de servicio por barberos y validación en `createService`
Firebase Storage rules for `/services/{serviceId}/{fileName}` SHALL allow users with `role == 'barber'` (in addition to `admin: true`) to create or update image files smaller than 5 MB, while keeping deletion restricted to `admin: true`. The `createService` server function SHALL validate an optional `imageUrl` (HTTPS URL) and persist it on `services/{id}`.

#### Scenario: Barbero sube imagen a Storage
- **WHEN** un usuario autenticado con `role == 'barber'` sube una imagen menor a 5 MB a `/services/{serviceId}/{fileName}`
- **THEN** Storage MUST permitir la escritura
- **AND** si un cliente sin rol `barber` ni `admin` intenta subir o si el barbero intenta borrar, Storage MUST rechazar la operación

#### Scenario: Validación de `imageUrl` en `createService`
- **WHEN** `createService` recibe un `imageUrl` que no es una URL HTTPS válida
- **THEN** el servidor MUST rechazar la petición sin crear el servicio
