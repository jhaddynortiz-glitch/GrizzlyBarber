## MODIFIED Requirements

### Requirement: Mis especialidades
The profile SHALL list the catalog services with the ones the barber offers marked, each with their own price, and let the barber activate or pause an offering, edit its price and duration (45–60 minutes), and add a catalog service they do not offer yet. Changes SHALL be validated by the server and MUST NOT alter existing appointments.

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

## ADDED Requirements

### Requirement: Disponibilidad en el perfil
The barber profile SHALL show today and the next 4 days with their free slots and the hour blocks of the selected day, and let the barber mark a whole day as inactive or block and unblock individual free hours.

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
