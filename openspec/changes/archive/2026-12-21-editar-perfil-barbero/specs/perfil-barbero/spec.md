# Delta Specification: `perfil-barbero` (`editar-perfil-barbero`)

## ADDED Requirements

### Requirement: Edición del perfil público del barbero
The barber SHALL be able to edit their public profile (`name`, `rank`, `bio`, `specialties` and profile photo) from `/barbero/perfil` via a Zod-validated server Cloud Function (`updateBarberProfile`) and upload their photo to `/barbers/{barberId}/{fileName}` in Firebase Storage (`< 5 MB`, `image/.*`), without altering server-managed fields (`rating`, `cutsCount`, `chairNumber`, `active`, `userId`).

#### Scenario: Editar datos y foto del perfil desde /barbero/perfil
- **WHEN** el barbero pulsa "Editar" en su cabecera de `/barbero/perfil`, modifica nombre, rango, bio, especialidades o sube una foto válida (< 5 MB) y guarda
- **THEN** la app MUST subir la foto a `/barbers/{barberId}/...` (si cambió) y llamar a `updateBarberProfile`
- **AND** la ficha pública del barbero en `/barbero/perfil`, el Inicio y el Paso 2 de reserva MUST mostrar los datos actualizados

#### Scenario: Validación y permisos en Storage y Cloud Function
- **WHEN** un usuario sin rol `barber` llama a `updateBarberProfile`, envía campos fuera de rango (ej. nombre < 3 caracteres), o intenta subir una foto a `/barbers/{otroId}/...` sin ser dueño ni `admin`
- **THEN** el sistema MUST rechazar la operación sin modificar la base de datos ni Storage
