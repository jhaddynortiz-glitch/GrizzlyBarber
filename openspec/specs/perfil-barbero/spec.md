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
The barber profile SHALL show today and the configured booking window (`business_config/shop.bookingDays` - 1 following days) with their free slots and the hour blocks of the selected day, let the barber toggle **"Trabajar este día"** on any day, adjust custom date hours (**"Cambiar horario"**) on both working and rest days, and clearly separate recurring hour rules (**"Bloqueos recurrentes"**) from single-day hour blocking.

#### Scenario: Día inactivo
- **WHEN** el barbero desactiva **"Trabajar este día"** en un día
- **THEN** los clientes MUST NOT poder reservar ese día
- **AND** si el día tiene citas activas (`confirmed`, `awaiting_payment`, `payment_review`) o retenciones vigentes, el sistema MUST avisarle y conservarlas

#### Scenario: Bloquear una hora
- **WHEN** el barbero elige un bloque disponible y pulsa **"Bloquear HH:mm solo este día"** en la barra contextual
- **THEN** ese bloque MUST mostrarse "Inactivo" y dejar de ofrecerse a los clientes

#### Scenario: Bloque con cita o en pago
- **WHEN** el barbero intenta bloquear un bloque que ya tiene una cita o está retenido para pago
- **THEN** el sistema MUST rechazarlo sin tocar la cita

#### Scenario: Desbloquear
- **WHEN** el barbero elige un bloque inactivo puntual y pulsa **"Desbloquear HH:mm"** en la barra contextual
- **THEN** el bloque MUST volver a estar disponible

#### Scenario: Día de descanso semanal y día laboral con switch unificado
- **WHEN** el barbero selecciona un día de descanso semanal sin horario especial
- **THEN** el switch **"Trabajar este día"** MUST mostrarse apagado con el texto **"Descansas este día"**
- **AND** al seleccionarse un día laboral normal sin cambios, el switch **"Trabajar este día"** MUST mostrarse encendido con su horario habitual y el botón **"Cambiar horario"**

#### Scenario: Ampliar o reducir horario en cualquier día
- **WHEN** el barbero pulsa **"Cambiar horario"** en un día activo (laboral o de descanso), elige `Desde` y `Hasta` válidos y guarda
- **THEN** el servidor MUST guardar `extraDays[fecha]` (y quitar `fecha` de `blockedDates` si estaba inactiva)
- **AND** la grilla de horas MUST actualizarse inmediatamente con los bloques del nuevo rango

#### Scenario: Volver al horario habitual
- **WHEN** un día laboral tiene un horario especial guardado y el barbero pulsa **"Volver a horario habitual"**
- **THEN** el servidor MUST eliminar `extraDays[fecha]`
- **AND** el día MUST recuperar su horario semanal base

#### Scenario: Recortar horario con citas o retenciones activas
- **WHEN** el barbero recorta el horario dejando fuera citas activas (`confirmed`, `awaiting_payment`, `payment_review`) o retenciones vigentes en `slots`
- **THEN** el sistema MUST mostrar un aviso con las citas/retenciones afectadas indicando que no se cancelan
- **AND** si el barbero confirma, MUST guardar el recorte conservando todas las citas sin cancelarlas

#### Scenario: Apagar día mediante Cloud Function con limpieza de fechas pasadas
- **WHEN** el barbero apaga o enciende **"Trabajar este día"** en un día laboral
- **THEN** la app MUST ejecutar la operación a través de una Cloud Function que depure fechas pasadas de `blockedDates` y limpie `extraDays[fecha]` si se apaga

#### Scenario: Bloqueo puntual de hora separado de bloqueos recurrentes
- **WHEN** el barbero NO tiene ninguna hora seleccionada en la grilla
- **THEN** solo MUST mostrarse el botón fijo **"Bloqueos recurrentes"** (que abre la hoja de reglas semanales)
- **AND** cuando selecciona una hora libre o bloqueada puntualmente, MUST mostrarse la barra contextual **"Bloquear HH:mm solo este día"** (o **"Desbloquear HH:mm"**) junto a **"Soltar"**, manteniendo fijo el botón **"Bloqueos recurrentes"**

#### Scenario: Ventana dinámica y zona horaria de Bolivia
- **WHEN** `business_config/shop.bookingDays` está configurado (por ejemplo en 5 o 14 días)
- **THEN** el perfil y la agenda del barbero MUST mostrar exactamente esa ventana de días
- **AND** `scheduleLabel` MUST calcular "hoy" usando la hora de Bolivia (`America/La_Paz`)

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

### Requirement: Configuración de horario semanal base desde el perfil
The barber profile SHALL provide a **"Mi horario semanal"** action below **"Bloqueos recurrentes"** that opens a bottom sheet for Monday through Sunday (`schedule`), letting the barber mark each weekday as working (`Desde` / `Hasta`) or rest (`Descansa`), so rest days start disabled by default each week.

#### Scenario: Guardar horario semanal base
- **WHEN** el barbero abre **"Mi horario semanal"**, apaga uno o más días (ej. Lunes y Domingo en `Descansa`), configura `Desde` y `Hasta` en los días activos y pulsa **"Guardar horario semanal"**
- **THEN** la Cloud Function `setWeeklySchedule` MUST validar el horario (`6 <= start < end <= 23`) y guardar `schedule` en `barbers/{barberId}`
- **AND** los días marcados como `Descansa` MUST aparecer por defecto con **"Trabajar este día"** apagado en el carrusel

#### Scenario: Aviso por citas activas futuras al cambiar el horario semanal
- **WHEN** el barbero pasa un día a descanso o recorta su horario dejando fuera citas activas futuras (`confirmed`, `awaiting_payment`, `payment_review`) o retenciones vigentes
- **THEN** el sistema MUST avisar antes de guardar indicando que las citas no se cancelan
- **AND** si confirma, MUST guardar `schedule` conservando las citas existentes
