# perfil-barbero Specification

## Purpose
Perfil del barbero: presentación, estado, turno y jornada, servicios ofrecidos y preferencias de sillón. La gestión de bloques y walk-ins está en `agenda-barbero` y la oferta de servicios en `catalogo`. Fuente: `docs/producto.md` §4.3 y §5.6.

## Requirements

### Requirement: Presentación del barbero
The barber profile SHALL show photo, name, rank, average rating, completed cuts count and chair number; rating and cuts count MUST be computed server-side.

#### Scenario: Ver perfil
- **WHEN** el barbero abre `/barbero/perfil`
- **THEN** el sistema MUST mostrar sus datos, rating y cortes realizados

#### Scenario: Edición de métricas
- **WHEN** un barbero intenta modificar su rating o sus cortes realizados
- **THEN** Firestore MUST rechazar la escritura

### Requirement: Estado actual y pausa
The barber SHALL be able to start a 15-minute pause that is shown as their current status.

#### Scenario: Iniciar pausa
- **WHEN** el barbero pulsa "Pausa 15m"
- **THEN** su estado MUST cambiar a "En pausa" hasta que termine el tiempo o la finalice
- **AND** la pausa NO SHALL bloquear ni modificar citas existentes

### Requirement: Turno y jornada semanal
The barber SHALL choose a shift (morning 09:00–14:00 or afternoon 14:00–21:00) and working weekdays; Sunday is off by default.

#### Scenario: Cambiar turno
- **WHEN** el barbero cambia de turno o de días laborables
- **THEN** los bloques ofrecidos a los clientes MUST recalcularse
- **AND** las citas confirmadas fuera de la nueva jornada MUST conservarse y mostrarse como aviso al barbero

### Requirement: Mis especialidades
The profile SHALL list the catalog services with the ones the barber offers marked, each with their own price, and let the barber activate or pause an offering, edit its price and duration (45–60 minutes), and add a catalog service they do not offer yet or create a brand new service. The "Agregar servicio" action SHALL always be available, even when the barber already offers every catalog service. Changes SHALL be validated by the server and MUST NOT alter existing appointments.

#### Scenario: Ver especialidades
- **WHEN** el barbero abre su perfil
- **THEN** el sistema MUST listar sus servicios activos con precio en Bs y duración

#### Scenario: Editar precio y duración
- **WHEN** el barbero toca un servicio que ofrece y guarda un precio mayor a 0 y una duración entre 45 y 60 minutos
- **THEN** el servidor MUST guardar la nueva oferta
- **AND** las citas ya reservadas MUST conservar su precio

#### Scenario: Pausar un servicio
- **WHEN** el barbero desmarca un servicio
- **THEN** ese servicio MUST dejar de ofrecerse a los clientes con ese barbero

#### Scenario: Datos inválidos
- **WHEN** el barbero envía un precio menor o igual a 0 o una duración fuera de 45–60
- **THEN** el servidor MUST rechazarlo sin guardar

#### Scenario: Agregar servicio siempre disponible
- **WHEN** el barbero pulsa "Agregar servicio" en `/barbero/perfil`
- **THEN** el botón MUST estar siempre activo y la hoja MUST abrir directamente el formulario de creación (nombre, descripción corta, precio y duración `30 min` / `60 min`)

#### Scenario: Crear servicio nuevo
- **WHEN** el barbero crea un servicio con nombre, descripción corta, precio mayor a 0 y duración válida (`30` o `60` minutos)
- **THEN** el sistema MUST crear el servicio en el catálogo, dejarlo activo en la oferta del creador y desactivado (`active: false`) en los demás barberos para que lo vean en "Mis servicios" y decidan si activarlo

#### Scenario: Nombre repetido
- **WHEN** el barbero crea un servicio cuyo nombre ya existe en el catálogo, sin distinguir mayúsculas, tildes ni espacios
- **THEN** el servidor MUST rechazarlo con un mensaje claro y NO SHALL crear nada

#### Scenario: Datos inválidos al crear
- **WHEN** el nombre o la descripción están vacíos o fuera de largo, el precio es menor o igual a 0 o la duración está fuera de 45–60
- **THEN** el servidor MUST rechazarlo sin crear el servicio

### Requirement: Preferencias de sillón
The barber SHALL be able to set chair preferences (music, courtesy offered), shown informationally.

#### Scenario: Guardar preferencias
- **WHEN** el barbero edita la música o la cortesía
- **THEN** el sistema MUST guardar el cambio en su perfil

### Requirement: Alertas de clientes VIP
The barber SHALL be able to enable or disable sound alerts when a scheduled client arrives.

#### Scenario: Preferencia de alertas
- **WHEN** el barbero cambia el toggle de alertas
- **THEN** el sistema MUST guardar la preferencia
- **AND** el comportamiento de la alerta MUST definirse junto con la llegada del cliente (pendiente)

### Requirement: Disponibilidad en el perfil
The barber profile SHALL show today and the next 9 days with their free slots and the hour blocks of the selected day, and let the barber mark a whole day as inactive or block and unblock individual free hours.

#### Scenario: Día inactivo
- **WHEN** el barbero activa "Inactivo todo el día" en un día
- **THEN** los clientes MUST NOT poder reservar ese día
- **AND** si el día tiene citas confirmadas, el sistema MUST avisarle y conservarlas

#### Scenario: Bloquear una hora
- **WHEN** el barbero elige un bloque disponible y pulsa "Bloquear hora"
- **THEN** ese bloque MUST mostrarse "Inactivo" y dejar de ofrecerse a los clientes

#### Scenario: Bloque con cita o en pago
- **WHEN** el barbero intenta bloquear un bloque que ya tiene una cita o está retenido para pago
- **THEN** el sistema MUST rechazarlo sin tocar la cita

#### Scenario: Desbloquear
- **WHEN** el barbero elige un bloque inactivo y pulsa "Desbloquear hora"
- **THEN** el bloque MUST volver a estar disponible

### Requirement: Indicador de carga al activar o pausar un servicio
When the barber toggles a service offering on or off in `/barbero/perfil` ("Mis servicios"), the circular toggle button for that service SHALL display a loading spinner and remain disabled until `setOffering` completes, and MUST restore the previous state and show an error message if it fails.

#### Scenario: Mostrar loader mientras se guarda la oferta
- **WHEN** el barbero pulsa el interruptor circular de un servicio en "Mis servicios"
- **THEN** ese botón MUST mostrar un indicador de carga (`aria-busy="true"` y spinner animado) y quedar deshabilitado mientras responde `setOffering`

#### Scenario: Error al activar o pausar servicio
- **WHEN** `setOffering` falla
- **THEN** el botón MUST quitar el loader, mantener el estado previo del servicio y mostrar el mensaje de error en pantalla

### Requirement: Foto opcional al crear un servicio desde el perfil del barbero
When creating a new service from `/barbero/perfil` (`OfferingSheet`), the barber SHALL be able to optionally attach an image (< 5 MB) that is uploaded to Firebase Storage and saved as `imageUrl` on the created service; if no image is selected, the service MUST be created without `imageUrl` and display the default scissors icon.

#### Scenario: Crear servicio nuevo con foto
- **WHEN** el barbero abre "Agregar servicio", elige una imagen válida (< 5 MB) y guarda el servicio
- **THEN** la app MUST subir la imagen a `/services/{draftKey}/{fileName}` en Storage y enviar su `imageUrl` a `createService`
- **AND** el servicio creado MUST mostrarse con esa foto en la carta de servicios

#### Scenario: Crear servicio nuevo sin foto
- **WHEN** el barbero crea un servicio sin seleccionar imagen
- **THEN** el servicio MUST crearse sin `imageUrl` y mostrarse con el ícono de tijeras por defecto

### Requirement: Edición del perfil público del barbero
The barber SHALL be able to edit their public profile (`name`, `rank`, `bio`, `specialties` and profile photo) from `/barbero/perfil` via a Zod-validated server Cloud Function (`updateBarberProfile`) and upload their photo to `/barbers/{barberId}/{fileName}` in Firebase Storage (`< 5 MB`, `image/.*`), without altering server-managed fields (`rating`, `cutsCount`, `chairNumber`, `active`, `userId`).

#### Scenario: Editar datos y foto del perfil desde /barbero/perfil
- **WHEN** el barbero pulsa "Editar" en su cabecera de `/barbero/perfil`, modifica nombre, rango, bio, especialidades o sube una foto válida (< 5 MB) y guarda
- **THEN** la app MUST subir la foto a `/barbers/{barberId}/...` (si cambió) y llamar a `updateBarberProfile`
- **AND** la ficha pública del barbero en `/barbero/perfil`, el Inicio y el Paso 2 de reserva MUST mostrar los datos actualizados

#### Scenario: Validación y permisos en Storage y Cloud Function
- **WHEN** un usuario sin rol `barber` llama a `updateBarberProfile`, envía campos fuera de rango (ej. nombre < 3 caracteres), o intenta subir una foto a `/barbers/{otroId}/...` sin ser dueño ni `admin`
- **THEN** el sistema MUST rechazar la operación sin modificar la base de datos ni Storage
