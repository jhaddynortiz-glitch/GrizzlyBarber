## ADDED Requirements

### Requirement: Gestión del catálogo base de servicios
The admin panel under `/admin/negocio` SHALL provide a "Servicios" tab showing all base catalog services (active and inactive) with photo, name, description, base price, duration, number of active barbers offering each service, TOP badge and active toggle, and SHALL allow creating and editing services via server Cloud Functions validated with Zod, uploading service photos to Storage (`admin` only), and logging every mutation in `adminLog`.

#### Scenario: Listar catálogo base en Negocio
- **WHEN** el admin abre `/admin/negocio` en la pestaña "Servicios"
- **THEN** el sistema MUST mostrar `CATÁLOGO BASE (N)` con todos los servicios activos e inactivos, su foto o ícono, nombre, descripción, precio base, duración, cantidad de barberos que lo ofrecen, badge `TOP` si está destacado y el botón "Editar"

#### Scenario: Crear o editar servicio desde Configurar servicio
- **WHEN** el admin pulsa "+ Servicio" o "Editar" y guarda foto, nombre, categoría (`Combo`, `Cabello`, `Barba`, `Spa`), descripción corta, precio base, duración, lista "¿Qué incluye?" y "Destacar con badge TOP"
- **THEN** una Cloud Function validada con Zod MUST guardar el servicio en `services/{id}` (rechazando nombres duplicados o campos inválidos) y registrar la acción en `adminLog`

#### Scenario: Activar o desactivar servicio sin afectar citas existentes
- **WHEN** el admin desactiva o reactiva un servicio desde su interruptor
- **THEN** la Cloud Function MUST actualizar `services/{id}.active` y registrar la acción en `adminLog`
- **AND** un servicio inactivo MUST ocultarse del Inicio y del paso 1 de reserva sin modificar las citas ya creadas ni su precio o duración congelados

#### Scenario: Subida de foto de servicio solo por admin
- **WHEN** un usuario intenta subir una imagen a `/services/{serviceId}/{fileName}` en Firebase Storage
- **THEN** Storage MUST permitir la escritura únicamente si el usuario tiene el claim `admin: true` y el archivo es una imagen menor a 5 MB, y MUST rechazar clientes o barberos sin acceso admin
