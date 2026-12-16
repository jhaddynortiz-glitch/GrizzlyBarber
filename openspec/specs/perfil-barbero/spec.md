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
