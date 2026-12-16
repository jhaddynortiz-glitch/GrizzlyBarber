## MODIFIED Requirements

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
