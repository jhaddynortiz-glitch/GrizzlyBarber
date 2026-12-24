# admin Specification

## Purpose

Panel de administración (Super Admin) de Grizzly Barber: quién puede entrar (acceso admin como permiso que se suma al rol de cliente o barbero), el marco del panel, qué puede leer el admin y cómo se registran sus acciones. Fuente: `docs/producto.md` §3, §4.4, §5.7 y §6.7.

## Requirements

### Requirement: Acceso al panel de administración

The system SHALL provide an administration panel under `/admin/**` that only users with the custom claim `admin: true` can open. Admin access is a permission added to the user's base role (client or barber), not a separate role: an admin MUST keep everything their base role allows. Admin access MUST only be granted or removed with the `set-admin` script (Admin SDK); there MUST NOT be any screen or callable to create admins.

#### Scenario: Admin inicia sesión
- **WHEN** un usuario con el claim `admin: true` inicia sesión, sea cliente o barbero
- **THEN** el sistema MUST llevarlo a `/admin`

#### Scenario: Usuario sin acceso admin abre el panel
- **WHEN** un cliente o un barbero sin el claim `admin: true` abre cualquier ruta `/admin/**`
- **THEN** el sistema MUST redirigirlo al inicio de su propio rol sin mostrar el panel

#### Scenario: Visitante abre el panel
- **WHEN** un visitante sin sesión abre una ruta `/admin/**`
- **THEN** el sistema MUST redirigir a `/login` y volver a esa ruta si quien inicia sesión tiene acceso admin

#### Scenario: Barbero que además es admin
- **WHEN** un barbero con acceso admin abre su agenda, su caja o su perfil
- **THEN** el sistema MUST mostrarlos como a cualquier barbero, y las Functions del barbero MUST aceptarlo
- **AND** si abre el Inicio o un área de cliente MUST ir a `/admin`

#### Scenario: Cliente que además es admin
- **WHEN** un cliente con acceso admin abre el Inicio, Reservar, Mis Citas o Perfil
- **THEN** el sistema MUST mostrarlos, y las Functions de cliente (reservar, pagar, cancelar, valorar) MUST aceptarlo
- **AND** si abre una ruta `/barbero/**` MUST ir a `/admin`

### Requirement: Marco del panel de administración

Every `/admin/**` screen SHALL be rendered inside the admin frame from Figma: a header with the eyebrow "SUPER ADMIN · <SECCIÓN>", the text "GRIZZLY BARBER" and the logo, and a bottom bar with the sections Resumen, Barberos, Reservas, Usuarios and Negocio. Sections without content yet MUST show the provisional "Pantalla en construcción" state.

#### Scenario: Navegación del admin
- **WHEN** un usuario con acceso admin navega por el panel
- **THEN** la barra inferior MUST mostrar Resumen, Barberos, Reservas, Usuarios y Negocio, con la sección actual destacada en dorado y marcada como página actual para lectores de pantalla
- **AND** el header MUST mostrar "SUPER ADMIN · " seguido del nombre de la sección actual

#### Scenario: Cambiar entre el panel y el área del rol base
- **WHEN** un usuario con acceso admin está en su Perfil (cliente o barbero)
- **THEN** MUST ver "Panel de administración", que lleva a `/admin`
- **AND** en Negocio del panel MUST ver "Ir a mi agenda" (barbero) o "Ir a la app de cliente" (cliente)
- **AND** un usuario sin acceso admin NO SHALL ver esos enlaces

#### Scenario: Cerrar sesión del admin
- **WHEN** el admin pulsa "Cerrar sesión" en Negocio
- **THEN** el sistema MUST terminar la sesión y volver al Inicio público, como en las demás áreas

### Requirement: Permisos de lectura del admin

Firestore and Storage rules SHALL let a user with admin access read appointments, users, coupons, rewards, payments and payment receipts of any user or barber. Every write performed for the admin MUST go through Cloud Functions that validate the claim; the rules MUST NOT allow the admin to write any collection directly, including `business_config`.

#### Scenario: Admin lee citas y usuarios
- **WHEN** un usuario con acceso admin lee una cita de cualquier cliente o barbero, o el documento de cualquier usuario
- **THEN** Firestore MUST permitir la lectura

#### Scenario: Cliente lee datos de otro
- **WHEN** un cliente o un barbero sin acceso admin intenta leer citas, usuarios, cupones o pagos que no le corresponden
- **THEN** Firestore MUST rechazar la lectura

#### Scenario: Escritura directa de configuración
- **WHEN** cualquier usuario, incluido el admin, intenta escribir en `business_config` desde la app
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Admin ve un comprobante
- **WHEN** un usuario con acceso admin abre el comprobante de pago de cualquier cita
- **THEN** Storage MUST permitir la lectura

### Requirement: Registro de acciones del admin

Cloud Functions that act for the admin SHALL validate the `admin: true` claim with a shared helper and MUST record each action in the server-only collection `adminLog` with `adminId`, `action`, `target`, `at` (server time) and `details`. No client, admin included, MUST be able to read or write `adminLog` directly.

#### Scenario: Llamada sin acceso admin
- **WHEN** una Function de admin recibe una llamada sin sesión o de un usuario sin el claim `admin: true`
- **THEN** MUST rechazarla (`unauthenticated` o `permission-denied`) sin modificar nada

#### Scenario: Acción registrada
- **WHEN** una Function de admin completa una acción
- **THEN** MUST quedar un documento en `adminLog` con quién, qué, sobre qué y cuándo

#### Scenario: Acceso directo al registro
- **WHEN** cualquier usuario intenta leer o escribir `adminLog` desde la app
- **THEN** Firestore MUST rechazarlo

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

### Requirement: Eliminación segura de servicios del catálogo
The admin panel SHALL allow an administrator to permanently delete an existing base service from the "Configurar servicio" sheet after explicit confirmation, and the server Cloud Function SHALL reject deletion whenever at least one appointment references that `serviceId`, cleaning up barber offerings, coupon references, Storage images and logging the deletion in `adminLog` when allowed.

#### Scenario: Confirmación y eliminación de servicio sin citas
- **WHEN** el admin edita un servicio existente en `/admin/negocio`, pulsa "Eliminar servicio", confirma la acción y no existe ninguna cita en `appointments` con ese `serviceId`
- **THEN** la Cloud Function `deleteCatalogService` MUST eliminar `services/{serviceId}`, borrar `offerings.{serviceId}` en los barberos que lo tuvieran, retirar ese `serviceId` de `coupons.serviceIds` si aplica, limpiar su imagen en Storage y registrar `delete-service` en `adminLog` dentro de la transacción

#### Scenario: Rechazo cuando el servicio tiene citas asociadas
- **WHEN** el admin intenta eliminar un servicio para el cual existe al menos una cita en `appointments` (en cualquier estado)
- **THEN** la Cloud Function MUST rechazar la operación sin modificar `services`, `barbers`, `coupons` ni `adminLog`
- **AND** la hoja "Configurar servicio" MUST mostrar el mensaje de error indicando desactivar el servicio en lugar de eliminarlo

#### Scenario: Acceso denegado o parámetro inválido
- **WHEN** un usuario sin el claim `admin: true` invoca `deleteCatalogService` o envía un `serviceId` inválido o inexistente
- **THEN** la Cloud Function MUST rechazar la solicitud (`unauthenticated`, `permission-denied`, `invalid-argument` o `not-found`) sin modificar la base de datos

### Requirement: Resumen · Caja del panel
El panel SHALL mostrar en `/admin` las pestañas Caja, Conversión y Demanda, y en Caja los ingresos del periodo elegido (Hoy, Semana o Mes, en hora de Bolivia) calculados en el servidor por la Cloud Function `getAdminSummary`, que solo responde a usuarios con acceso admin. Un ingreso es una cita `completed` del periodo, por su precio congelado; lo cobrado por QR es el adelanto pagado más el saldo cobrado por QR, y el resto es efectivo.

#### Scenario: Elegir el periodo
- **WHEN** el admin abre `/admin`
- **THEN** MUST ver la pestaña Caja activa, el selector Hoy · Semana · Mes (Mes por defecto) y el calendario del mes actual, con punto en los días que tienen cortes cobrados
- **AND** al tocar un día MUST mostrar ese día, la semana de lunes a domingo que lo contiene o su mes, según el modo
- **AND** NO SHALL poder elegir días futuros

#### Scenario: Entrada en bruto
- **WHEN** se carga el resumen de un periodo
- **THEN** MUST mostrar la entrada en bruto en Bs, los cortes cobrados, el promedio por cliente y la división QR / efectivo en Bs y %
- **AND** MUST mostrar la variación porcentual contra el periodo anterior equivalente (día, semana o mes anterior), en verde si sube y en rojo si baja, y NO SHALL mostrarla si el periodo anterior no tuvo ingresos

#### Scenario: Tarjetas de ticket, cortes y canceladas
- **WHEN** se carga el resumen
- **THEN** MUST mostrar el ticket promedio por cliente, los cortes divididos en app (reserva) y local (walk-in) y las canceladas del periodo con cuántas fueron "no llegó" (`no_show`)
- **AND** las reservas que el cliente soltó sin pagar (horario liberado o vencido) NO SHALL contar como canceladas

#### Scenario: Ingresos por semana y rendimiento por barbero
- **WHEN** se carga el resumen
- **THEN** MUST mostrar los ingresos y cortes de cada semana (lunes a domingo, recortada al mes) del mes del periodo, resaltando la de mayores ingresos
- **AND** MUST listar a los barberos activos ordenados por ingresos, con ingresos, % del total, cortes, rating y precio promedio

#### Scenario: Cálculo en el servidor
- **WHEN** un usuario sin acceso admin llama a `getAdminSummary`
- **THEN** la función MUST rechazarlo con `permission-denied`
- **AND** el navegador del admin NO SHALL leer las citas una por una para armar el resumen

#### Scenario: Carga, vacío y error
- **WHEN** el resumen está cargando, el periodo no tiene cortes o la función falla
- **THEN** MUST mostrar un esqueleto de carga, un estado vacío ("Sin cortes cobrados en este periodo") o un error con "Reintentar", sin datos de ejemplo del Figma

#### Scenario: Pestañas pendientes
- **WHEN** el admin elige Conversión o Demanda
- **THEN** la URL MUST pasar a `/admin?tab=conversion` o `/admin?tab=demanda` y mostrar "Pantalla en construcción" hasta que se implementen

### Requirement: Medición del embudo de la web
El sistema SHALL registrar contadores diarios sin datos personales en `metrics_daily/{YYYY-MM-DD}` (fecha en hora de Bolivia): visitas al Inicio, servicio elegido, barbero elegido, día y hora elegidos, citas confirmadas, vistas por servicio y reservas por servicio. Solo el servidor MUST escribir y leer esos contadores.

#### Scenario: Pasos del embudo informados por la web
- **WHEN** un visitante, con o sin sesión, abre el Inicio o continúa desde los pasos 1, 2 o 3 de la reserva
- **THEN** la web MUST informar el paso a la Cloud Function `trackFunnelEvent` con un identificador de sesión aleatorio que no se vincula a la cuenta
- **AND** la función MUST sumar el paso una sola vez por sesión y por día, aunque se repita
- **AND** un fallo al informar NO SHALL bloquear ni retrasar la reserva

#### Scenario: Vistas por servicio
- **WHEN** un visitante toca un servicio en el Inicio o lo elige en el paso 1
- **THEN** MUST sumarse una vista de ese servicio, una sola vez por sesión, servicio y día

#### Scenario: Confirmadas y reservas por servicio en el servidor
- **WHEN** una cita reservada desde la app (no walk-in) pasa a `confirmed`, por pago verificado o por servicio gratis
- **THEN** un trigger MUST sumar una confirmada y una reserva de su servicio en el día en que se confirmó, una sola vez por cita

#### Scenario: Sin escritura directa
- **WHEN** cualquier usuario intenta leer o escribir `metrics_daily` desde la app
- **THEN** las reglas MUST rechazarlo

### Requirement: Resumen · Conversión del panel
La pestaña Conversión del Resumen (`/admin?tab=conversion`) SHALL mostrar, para el periodo elegido con el mismo selector y calendario de Caja, las métricas calculadas por la Cloud Function `getAdminConversion`, que solo responde a usuarios con acceso admin.

#### Scenario: Conversión y embudo
- **WHEN** el admin abre la pestaña Conversión
- **THEN** MUST ver "De cada 100 visitas, N reservan" con el % de reserva, las visitas al Inicio y las citas confirmadas del periodo
- **AND** MUST ver el embudo de 5 pasos (visitan la web, eligen servicio, eligen barbero, eligen día y hora, confirmadas) con la cantidad de cada paso, su % sobre el paso anterior y la caída entre pasos
- **AND** si no hubo visitas MUST mostrar un estado vacío en lugar de porcentajes

#### Scenario: Resultado de pagos QR
- **WHEN** se carga la pestaña
- **THEN** MUST mostrar los intentos de pago QR de las citas del periodo (reservas de la app con adelanto) divididos en confirmados, sin pagar (el cliente liberó el horario) y expirados, con cantidades y %

#### Scenario: Servicios vistos vs reservados
- **WHEN** se carga la pestaña
- **THEN** MUST listar los servicios con vistas o reservas en el periodo, ordenados por vistas, con "reservados / vistos (%)"
- **AND** "Crear cupón gancho" MUST llevar a Negocio › Cupones (`/admin/negocio?tab=cupones`)

#### Scenario: Motivos de cancelación
- **WHEN** se carga la pestaña
- **THEN** MUST mostrar las citas canceladas del periodo (sin contar las liberadas sin pagar) agrupadas por motivo, con % y cantidad, el % que representan sobre las citas del periodo y cuántas canceló el cliente y cuántas el barbero

#### Scenario: Carga, error y acceso
- **WHEN** la pestaña está cargando o la función falla
- **THEN** MUST mostrar un esqueleto o un error con "Reintentar"
- **AND** un usuario sin acceso admin que llame a `getAdminConversion` MUST recibir `permission-denied`

### Requirement: Resumen · Demanda del panel
La pestaña Demanda del Resumen (`/admin?tab=demanda`) SHALL mostrar, para el periodo elegido con el mismo selector y calendario de Caja, la ocupación, los cupos y la retención calculados por la Cloud Function `getAdminDemand`, que solo responde a usuarios con acceso admin. El periodo se considera solo hasta hoy (hora de Bolivia): los días futuros no cuentan. La función MUST NOT leer el historial completo de citas: la retención sale de agregados sobre `adminClients` y de las fotos diarias `retention_daily`, que mantiene el servidor.

#### Scenario: Ocupación por hora
- **WHEN** el admin abre la pestaña Demanda
- **THEN** MUST ver una grilla de 09:00 a 20:00 por lunes a domingo con el % de bloques ocupados en cada celda
- **AND** un bloque disponible MUST ser una hora dentro de la jornada de un barbero activo ese día (incluidos sus días extra), sin bloqueos recurrentes ni horas bloqueadas
- **AND** un bloque ocupado MUST ser uno disponible con una cita `payment_review`, `confirmed`, `completed` o `no_show` (incluidos walk-in y el segundo bloque de "2 personas")
- **AND** cada celda MUST pintarse Flojo (< 45 %), Normal (45–79 %) o Lleno (80 %+), con la leyenda debajo, y mostrar "—" si no hubo bloques disponibles

#### Scenario: Cupos libres vs ocupados
- **WHEN** se carga la pestaña
- **THEN** MUST mostrar por cada día de la semana el % ocupado y cuántos bloques quedaron libres, con el mismo color de la leyenda

#### Scenario: Retención de clientes
- **WHEN** se carga la pestaña
- **THEN** MUST contar a los clientes con al menos una cita completada hasta el fin del periodo (o hoy) y dividirlos en nuevos (primera visita dentro del periodo), recurrentes (no nuevos, última visita hace menos de 45 días) y sin volver (última visita hace 45 días o más), con cantidad y %
- **AND** MUST mostrar la frecuencia promedio en días entre visitas de los clientes con dos o más, y cuántos clientes tienen hoy un sello menos de los necesarios para el premio
- **AND** los walk-in sin cliente NO SHALL contar en la retención

#### Scenario: Retención sin leer el historial
- **WHEN** se calcula la retención de un periodo que llega hasta hoy
- **THEN** la función MUST obtenerla con consultas `count()` y `sum()` sobre `adminClients`, sin leer documentos de `appointments` fuera del periodo
- **WHEN** se calcula la retención de un periodo ya terminado
- **THEN** la función MUST leer la foto `retention_daily` del último día del periodo y la del día anterior a su comienzo
- **AND** en ambos casos los números MUST ser iguales a los que da el cálculo sobre todas las citas completadas, para el mismo periodo

#### Scenario: Foto diaria de la retención
- **WHEN** pasa la medianoche en hora de Bolivia
- **THEN** el servidor MUST escribir la foto de la retención de ayer y rehacer las de los 7 días anteriores
- **AND** cada foto MUST guardar solo totales, sin datos personales: clientes con visita, clientes activos en los últimos 45 días, la suma de días entre visitas y la cantidad de intervalos entre visitas
- **AND** las reglas de seguridad MUST negar a la app toda lectura y escritura de `retention_daily`

#### Scenario: Foto que falta
- **WHEN** falta la foto de un día posterior al comienzo de las fotos
- **THEN** la función MUST calcular la retención de ese periodo sobre las citas completadas, como antes, y dejar un aviso en el log

#### Scenario: Cupón para horas flojas
- **WHEN** el admin toca "Crear cupón para horas flojas"
- **THEN** MUST ir a `/admin/negocio?tab=cupones&dias=<días>&horas=<horas>`, donde `dias` son los días de la semana (0 = domingo … 6 = sábado) y `horas` las horas ("09:00"), separados por comas, cuya ocupación del periodo es Floja
- **AND** si no hay horas flojas MUST ir a `/admin/negocio?tab=cupones` sin parámetros

#### Scenario: Carga, vacío, error y acceso
- **WHEN** la pestaña está cargando, el periodo no tiene bloques disponibles o la función falla
- **THEN** MUST mostrar un esqueleto, un estado vacío o un error con "Reintentar"
- **AND** un usuario sin acceso admin que llame a `getAdminDemand` MUST recibir `permission-denied`

### Requirement: Lista y detalle de barberos
El panel SHALL mostrar en `/admin/barberos` a todos los barberos y en `/admin/barberos/:id` el detalle de uno, con los datos que devuelve la Cloud Function `getAdminBarbers`, que solo responde a usuarios con acceso admin.

#### Scenario: Lista con filtros
- **WHEN** el admin abre `/admin/barberos`
- **THEN** MUST ver "N activos · N inactivos" y los filtros Todos, Activos e Inactivos con su cantidad
- **AND** por cada barbero MUST ver sus iniciales, nombre, n.º de sillón, correo (si tiene cuenta vinculada), estado, cortes, ingresos y rating, con "Ver detalle" y "Quitar rol"
- **AND** el estado MUST ser Activo, En pausa (activo con una pausa vigente que puso el propio barbero) o Inactivo; En pausa cuenta como activo en los filtros
- **AND** cortes e ingresos MUST ser los del mes actual (citas completadas, hora de Bolivia)
- **AND** "Quitar rol" NO SHALL estar disponible para un barbero inactivo

#### Scenario: Detalle con Caja y cuentas
- **WHEN** el admin toca "Ver detalle"
- **THEN** MUST ver la cabecera del barbero (iniciales, nombre, sillón, rating, correo y estado) y las pestañas Métricas, Agenda y Servicios
- **AND** Métricas MUST mostrar la Caja y cuentas de ese barbero igual que la ve él: periodo Día, Semana o Mes con calendario, total ganado, total de cortes, métodos de cobro (QR vs efectivo con %) y el detalle diario con bruto y neto del barbero
- **AND** Agenda y Servicios MUST mostrar "Pantalla en construcción" hasta `[admin] agenda-y-servicios-del-barbero`
- **AND** un id que no existe MUST mostrar "No encontramos a este barbero" con un enlace a la lista

#### Scenario: Carga y error
- **WHEN** la lista o el detalle están cargando o la función falla
- **THEN** MUST mostrar un esqueleto o un error con "Reintentar"

### Requirement: Quitar el rol de barbero
El admin SHALL poder quitar el rol a un barbero activo sin dejar clientes sin atender (AD5, AD7). La revisión y la quita corren en Cloud Functions (`previewRemoveBarber`, `removeBarber`) solo para usuarios con acceso admin; la quita es una transacción y queda registrada en `adminLog`.

#### Scenario: Hoja de confirmación
- **WHEN** el admin toca "Quitar rol"
- **THEN** la hoja MUST mostrar al barbero, cuántas citas futuras tiene (en revisión de pago o confirmadas, desde ahora) y cuántas se reasignarán
- **AND** MUST explicar qué pasará: su cuenta vuelve a ser de cliente (conserva el acceso admin si lo tiene), deja de aparecer en la reserva y se conserva su historial de cortes e ingresos

#### Scenario: Reasignación automática
- **WHEN** el admin confirma y todas las citas futuras tienen otro barbero libre
- **THEN** cada cita MUST pasar a un barbero activo que trabaje ese día y hora (jornada, días extra, sin bloqueos), tenga ese servicio activo en su oferta y tenga libres todos los bloques de la cita
- **AND** la cita MUST conservar precio, duración, adelanto, código y estado, cambiar `barberId` y `barberName` y guardar `reassignedFrom`; sus bloques MUST pasar al nuevo barbero
- **AND** si hay varios candidatos MUST elegirse el de mejor rating (y luego por nombre), sin asignar dos citas al mismo bloque de un barbero
- **AND** el cliente MUST ver el nuevo barbero en Mis Citas

#### Scenario: Quita del rol
- **WHEN** termina la reasignación
- **THEN** el barbero MUST quedar inactivo (`active: false`, `removedAt`) y desvinculado de su cuenta, sin aparecer en la reserva
- **AND** su cuenta MUST perder el claim de barbero y conservar `admin` si lo tenía
- **AND** su historial (citas pasadas, cortes, ingresos, reseñas) MUST conservarse
- **AND** MUST registrarse en `adminLog` la quita y cada reasignación

#### Scenario: Citas sin barbero libre
- **WHEN** alguna cita futura no tiene ningún barbero libre que ofrezca su servicio
- **THEN** `removeBarber` NO SHALL cambiar nada y MUST devolver esas citas
- **AND** la hoja MUST listarlas (día, hora, cliente y servicio) y pedir resolverlas antes (reprogramar o cancelar con devolución), con el botón de confirmar deshabilitado

#### Scenario: Sin acceso admin
- **WHEN** un usuario sin acceso admin llama a `getAdminBarbers`, `previewRemoveBarber` o `removeBarber`
- **THEN** la función MUST rechazarlo con `permission-denied`

### Requirement: Alta de barbero desde el panel de administración
The admin panel under `/admin/barberos` SHALL allow an admin to look up an existing account by email, assign an available chair, grant `role: 'barber'` and `barberId` (preserving `admin: true`), create `barbers/{id}` via Zod-validated Functions, and log to `adminLog`, keeping unconfigured barbers hidden from booking.

#### Scenario: Buscar cuenta por correo y verificar estado
- **WHEN** el admin abre "+ Agregar" en `/admin/barberos`, ingresa un correo y pulsa "Buscar"
- **THEN** la Cloud Function `lookupUserByEmail` MUST validar el correo con Zod y mostrar la cuenta encontrada (iniciales, nombre, celular si existe, rol actual y marca "Existe")
- **AND** si no existe cuenta con ese correo o la cuenta ya tiene rol de barbero, el sistema MUST mostrar un error claro sin permitir asignar

#### Scenario: Asignar rol de barbero con preservación de acceso admin
- **WHEN** el admin elige un n.º de sillón disponible para la cuenta encontrada (cliente o cliente con acceso `admin: true`) y pulsa "Asignar rol de barbero"
- **THEN** la Cloud Function `assignBarber` MUST crear `barbers/{id}` con su nombre, `userId`, sillón asignado, `active: true`, sin jornada ni servicios activos, asignar los claims `role: 'barber'` + `barberId` conservando `admin: true` si existía, y registrar `assign-barber` en `adminLog`

#### Scenario: Rechazo por sillón ocupado o acceso sin permiso
- **WHEN** se intenta asignar un sillón ocupado por otro barbero activo o un usuario sin el claim `admin: true` llama a `lookupUserByEmail` o `assignBarber`
- **THEN** la Cloud Function MUST rechazar la solicitud sin modificar Firebase Auth, `barbers` ni `adminLog`

#### Scenario: Barbero nuevo oculto en Inicio y reserva hasta configurarse
- **WHEN** un barbero recién creado aún no tiene jornada configurada o no tiene al menos un servicio activo en `offerings`
- **THEN** NO SHALL mostrarse en el carrusel del Inicio ni en los pasos 1 y 2 de reserva, pero SÍ MUST aparecer en `/admin/barberos` y poder entrar a `/barbero/perfil` para configurarse

### Requirement: Agenda y cobro del barbero desde el panel admin
The admin panel under `/admin/barberos/:id` ("Agenda" tab) SHALL display the barber's bookable days with available slots, filterable appointments (`Todos`, `Pendientes`, `Finalizados`), client details ("Ver ficha") and payment completion ("Finalizar y cobrar", awarding loyalty stamps), reusing the barber Cloud Functions authorized for `admin: true` and recording every admin action in `adminLog`.

#### Scenario: Ver citas del día y filtrar en Agenda del detalle
- **WHEN** el admin abre la pestaña "Agenda" de `/admin/barberos/:id`
- **THEN** MUST ver el carrusel de los días reservables con sus cupos, los filtros `Todos`, `Pendientes` y `Finalizados` con conteos y las citas del día elegido con cliente, servicio, estado, total, abono de reserva, saldo y nota del cliente

#### Scenario: Ver ficha y finalizar/cobrar una cita como admin
- **WHEN** el admin pulsa "Ver ficha" o "Finalizar y cobrar" sobre una cita pendiente del barbero
- **THEN** el sistema MUST reutilizar `getClientProfile`, `completeAppointment` o `markNoShow` autorizados para `admin: true`, sumar el sello de fidelización al completar y registrar la acción en `adminLog`

### Requirement: Disponibilidad y servicios del barbero desde el panel admin
The admin panel under `/admin/barberos/:id` ("Servicios" tab) SHALL let an admin toggle full-day inactivity, block or unblock individual hours and recurring block rules without overwriting existing bookings, and enable, edit or add the barber's service offerings via Cloud Functions audited in `adminLog`.

#### Scenario: Bloquear día o horas sin pisar citas activas
- **WHEN** el admin activa "Inactivo todo el día", bloquea o desbloquea una hora libre, o guarda un bloqueo recurrente en "Servicios" del detalle
- **THEN** la Cloud Function correspondiente (`setBarberDayInactive`, `toggleHourBlock`, `setBlockRule` o `setExtraDay`) MUST autorizar al admin sobre ese `barberId`, impedir bloquear horas con citas o retenciones activas y registrar la acción en `adminLog`

#### Scenario: Activar, editar o agregar servicios del barbero como admin
- **WHEN** el admin activa/pausa un servicio, edita su precio o duración, o crea un servicio nuevo en "Mis servicios" de `/admin/barberos/:id`
- **THEN** `setOffering` o `createService` MUST aplicarlo sobre `barbers/{id}` y registrar la acción en `adminLog`

#### Scenario: Rechazo sin acceso admin ni rol de barbero dueño
- **WHEN** un cliente o un barbero distinto sin `admin: true` intenta operar la agenda, bloqueos o servicios de otro `barberId`
- **THEN** la Cloud Function MUST rechazar la llamada (`permission-denied`) sin modificar la base de datos

### Requirement: Configuración del negocio en Ajustes
The admin panel under `/admin/negocio?tab=ajustes` SHALL display and allow editing the business configuration stored in `business_config/shop` and `business_config/loyalty` through a server Cloud Function validated with Zod (admin-only) and logged in `adminLog`. Changes MUST apply only to new bookings and newly issued rewards without altering existing appointments or issued rewards.

#### Scenario: Cargar valores actuales en Negocio › Ajustes
- **WHEN** el admin abre `/admin/negocio?tab=ajustes`
- **THEN** el sistema MUST cargar `business_config/shop` y `business_config/loyalty` (usando valores por defecto cuando falte algún campo opcional) y mostrar los bloques de **Pagos QR y reservas**, **Ventana de reservas**, **Tarjeta Grizzly**, **Reparto barbero/salón** y **Ubicación y horario**, además de **Cerrar sesión**

#### Scenario: Editar pagos QR, cuenta BNB y reparto barbero/salón
- **WHEN** el admin modifica el adelanto fijo en Bs, el tiempo para pagar el QR en minutos, los datos de la cuenta QR del BNB (banco, titular, número de cuenta, concepto, vigencia), la imagen del QR BNB o el porcentaje de reparto del barbero y pulsa "Guardar cambios"
- **THEN** la Cloud Function `updateBusinessConfig` MUST validar con Zod que el adelanto sea positivo y no supere el precio mínimo de los servicios activos, que el tiempo de pago sea un entero válido (entre 5 y 60 min) y que el reparto esté entre 1 y 100 %
- **AND** MUST actualizar `business_config/shop` y registrar la acción en `adminLog`
- **AND** las citas ya creadas MUST conservar su adelanto, plazo de pago y reparto originales

#### Scenario: Subir imagen del QR BNB a Storage
- **WHEN** el admin selecciona una nueva imagen de QR BNB en Ajustes
- **THEN** Firebase Storage MUST permitir la subida únicamente a usuarios con el claim `admin: true` (imagen menor a 5 MB en `/config/qr-bnb/...`) y rechazar a clientes o barberos sin acceso admin

#### Scenario: Configurar ventana de reservas
- **WHEN** el admin selecciona los días de anticipación entre `5`, `7`, `10`, `14` o `30` (10 por defecto) y guarda
- **THEN** la Cloud Function MUST persistir `bookingDays` en `business_config/shop`
- **AND** el selector de días del cliente, la disponibilidad en vivo, los bloqueos y días extra del barbero y las validaciones del servidor MUST usar el `bookingDays` configurado en lugar de un valor fijo

#### Scenario: Aplicar el tiempo de pago configurado a citas nuevas
- **WHEN** un cliente crea una reserva en el paso 4
- **THEN** el servidor MUST calcular `paymentDeadline` y `heldUntil` usando `holdMinutes` vigente en `business_config/shop` (10 minutos por defecto) en lugar de una constante fija

#### Scenario: Configurar Tarjeta Grizzly y vencimiento de premios
- **WHEN** el admin edita los cortes requeridos para 1 servicio gratis (`cutsRequired`, 5 por defecto) y la vigencia del premio en días (`rewardValidityDays`, 90 por defecto) y guarda
- **THEN** la Cloud Function MUST validar ambos enteros positivos y actualizar `business_config/loyalty`
- **AND** al completar un corte que otorgue un premio, el servidor MUST leer `cutsRequired` y `rewardValidityDays` de `business_config/loyalty` y guardar `expiresAt` en el documento creado en `rewards`
- **AND** la interfaz del cliente MUST mostrar la meta `cutsRequired` configurada

#### Scenario: Configurar ubicación y horario de atención
- **WHEN** el admin edita nombre, dirección, ciudad, coordenadas (`lat`, `lng`) o el horario semanal de atención en Ajustes y guarda
- **THEN** la Cloud Function MUST validar los rangos de coordenadas y bloques horarios y actualizar `business_config/shop`
- **AND** la sección "Nuestra ubicación" en el Inicio MUST reflejar los datos actualizados

#### Scenario: Validación y control de acceso en Cloud Function
- **WHEN** un usuario sin el claim `admin: true` invoca `updateBusinessConfig`, o un admin envía valores fuera de rango (ej. adelanto mayor al servicio activo más barato, `bookingDays` fuera de `{5, 7, 10, 14, 30}`)
- **THEN** la Cloud Function MUST rechazar la operación (`permission-denied` o `invalid-argument`) sin modificar `business_config` ni escribir en `adminLog`

### Requirement: Gestión de cupones desde Negocio › Cupones
The admin panel under `/admin/negocio?tab=cupones` SHALL list all coupons with status toggle, usage progress (`usedCount / maxUses`), summary, copyable `/reservar?cupon=CODE` link, and a "Configurar cupón" sheet (`saveAdminCoupon`) validated with Zod (admin-only, logged in `adminLog`) supporting `discount` (Bs), `serviceIds`, `barberIds`, `validDays`, `validHours`, `validFrom..validUntil`, `maxUses` and `maxUsesPerClient`. Query params `?dias=...&horas=...` from Demanda SHALL prefill the creation sheet.

#### Scenario: Crear y editar cupón de descuento
- **WHEN** el admin abre `/admin/negocio?tab=cupones`, pulsa "+ Cupón" (o "Editar"), configura código, descuento en Bs, texto visible, límites, servicios, barberos, días, horarios y vigencia, y guarda
- **THEN** la Cloud Function `saveAdminCoupon` MUST validar los datos con Zod, guardar en `coupons/{CODE}` y registrar la acción en `adminLog`

#### Scenario: Activar o desactivar cupón
- **WHEN** el admin cambia el interruptor de un cupón
- **THEN** `toggleAdminCoupon` MUST actualizar `coupons/{CODE}.active` y registrar en `adminLog` sin afectar citas ya creadas

### Requirement: Reservas del panel
The admin panel SHALL show at `/admin/reservas` the appointments of every barber, read on the server by the admin-only Cloud Function `getAdminBookings`, with a search box, the filters Incidencias, Todas, Canceladas and No-show, and a paginated list from the most recent day and hour. Appointments still `awaiting_payment` or `expired` MUST NOT be listed, except expired or released ones with a late deposit to refund. The function MUST read the page from the server-only index `adminBookings`, which the server keeps in sync with `appointments`, and MUST NOT read the whole appointment history on each call.

#### Scenario: Abrir Reservas
- **WHEN** el admin abre `/admin/reservas`
- **THEN** MUST ver el título, el buscador, los filtros con Incidencias seleccionado y su conteo, y las citas de ese filtro
- **AND** Incidencias MUST incluir las citas en `payment_review` y las que tienen `depositStatus: 'refund_pending'`
- **AND** si no hay incidencias MUST mostrar un estado vacío ("Sin incidencias pendientes")

#### Scenario: Filtrar
- **WHEN** el admin elige Todas, Canceladas o No-show
- **THEN** la lista MUST mostrar todas las citas listables, solo las `cancelled` o solo las `no_show`, de cualquier barbero
- **AND** el filtro MUST resolverse en la consulta de Firestore, no en memoria

#### Scenario: Buscar
- **WHEN** el admin escribe en el buscador
- **THEN** la lista MUST mostrar solo las citas del filtro elegido cuyo nombre del cliente o del barbero, o alguna de sus palabras, empieza por el texto (sin distinguir mayúsculas ni tildes), o cuyo código `#GB-` empieza por el texto (con o sin "#GB-")
- **AND** la búsqueda MUST hacerse en el servidor con claves de búsqueda guardadas en `adminBookings`, combinada con el filtro elegido
- **AND** un texto que solo aparece en medio de una palabra (por ejemplo "ere" para "Pérez") MUST NOT encontrar la cita

#### Scenario: Tarjeta de la cita
- **WHEN** se muestra una cita
- **THEN** la tarjeta MUST mostrar código, día y hora, servicio, precio, adelanto con su estado, cupón si lo tiene, cliente, barbero y estado
- **AND** si está "Por verificar" MUST mostrar lo informado por el cliente y el enlace a su comprobante
- **AND** si está cancelada MUST mostrar el motivo y quién canceló

#### Scenario: Paginación
- **WHEN** hay más citas que las de una página
- **THEN** MUST mostrar "Ver más", que carga la página siguiente sin repetir citas
- **AND** cada página MUST leerse en Firestore con orden por fecha y hora descendente, un límite de 20 citas y un cursor de texto (el id de la última cita mostrada)
- **AND** una página MUST leer como máximo 21 documentos de `adminBookings` más el documento del cursor, además de los conteos de Incidencias con `count()`

#### Scenario: Cursor que ya no existe
- **WHEN** el admin pide la página siguiente y la cita del cursor ya no está en el índice
- **THEN** la función MUST responder `failed-precondition` con un mensaje que pide actualizar la lista

#### Scenario: Índice al día
- **WHEN** se crea, cambia o borra una cita
- **THEN** el servidor MUST crear, reemplazar o borrar su fila de `adminBookings` según sea listable, de forma idempotente
- **AND** las reglas de seguridad MUST negar a la app toda lectura y escritura de `adminBookings`

#### Scenario: Caché de la lista
- **WHEN** el admin vuelve a una combinación de filtro, búsqueda y página que ya pidió hace menos de 2 minutos en la misma pestaña
- **THEN** el panel MUST mostrarla sin volver a llamar a `getAdminBookings`
- **AND** el caché MUST vaciarse con el botón **Actualizar**, al confirmar o rechazar un pago, al registrar una devolución y al cerrar sesión
- **AND** el caché MUST vivir solo en la memoria de la pestaña, nunca en `localStorage`

#### Scenario: Aprobar o rechazar un QR
- **WHEN** el admin pulsa "Confirmar pago" o "Rechazar" en una cita "Por verificar"
- **THEN** el sistema MUST usar `reviewPayment` como admin, con su mismo efecto que para el barbero, y registrar la acción en `adminLog`
- **AND** la lista y el conteo de Incidencias MUST actualizarse

#### Scenario: Acceso sin permiso
- **WHEN** un usuario sin acceso admin llama a `getAdminBookings`
- **THEN** la función MUST rechazarlo con `permission-denied`

#### Scenario: Carga y error
- **WHEN** la lista está cargando o la función falla
- **THEN** MUST mostrar un esqueleto de carga o un error con "Reintentar", sin datos de ejemplo del Figma

### Requirement: Devoluciones registradas por el admin
The admin SHALL be able to record that a pending deposit refund was made, through the Cloud Function `markRefundDone` (admin only). The function MUST change `depositStatus` from `refund_pending` to `refunded`, mark the payment order as refunded and record the action in `adminLog`, in one transaction. How the money is returned stays outside the app (§11.1).

#### Scenario: Marcar devolución como hecha
- **WHEN** el admin pulsa "Marcar devolución como hecha" en una cita con devolución pendiente y lo confirma
- **THEN** la cita MUST pasar a `depositStatus: 'refunded'` y su orden de pago a `refunded`
- **AND** MUST quedar en `adminLog` la acción `mark-refund-done` sobre esa cita
- **AND** el cliente MUST ver "Adelanto devuelto" en Mis citas

#### Scenario: Llamada repetida
- **WHEN** `markRefundDone` se llama sobre una cita que ya está `refunded`
- **THEN** MUST responder sin error y sin volver a escribir ni registrar

#### Scenario: Cita sin devolución pendiente
- **WHEN** `markRefundDone` se llama sobre una cita cuyo `depositStatus` no es `refund_pending` ni `refunded`
- **THEN** MUST rechazarla (`failed-precondition`) sin modificar nada

#### Scenario: Sin acceso admin
- **WHEN** un cliente o un barbero sin acceso admin llama a `markRefundDone`
- **THEN** MUST rechazarlo con `permission-denied` sin modificar nada

### Requirement: Acciones pendientes en el Resumen
The Caja tab of the admin Resumen SHALL show an "Acciones pendientes" block with the number of payments awaiting verification and of pending refunds, computed on the server with `count()` over `adminBookings`, linking to Reservas with the Incidencias filter. When there are none it MUST say so. The block MUST share the session cache of Reservas.

#### Scenario: Hay incidencias
- **WHEN** el admin abre Resumen · Caja y hay pagos por verificar o devoluciones pendientes
- **THEN** MUST ver cuántos hay de cada tipo y un enlace "Ver en Reservas" que abre `/admin/reservas` con Incidencias

#### Scenario: Sin incidencias
- **WHEN** no hay pagos por verificar ni devoluciones pendientes
- **THEN** el bloque MUST indicar "Sin acciones pendientes"

#### Scenario: Volver al Resumen
- **WHEN** el admin vuelve a Resumen · Caja antes de que pasen 2 minutos desde que se pidieron los conteos, sin haber cambiado una incidencia
- **THEN** el bloque MUST mostrar los conteos guardados sin volver a llamar a `getAdminBookings`

### Requirement: Gestión unificada de disponibilidad y horarios del barbero desde Admin
The Admin barber services tab (`AdminBarberServicesTab`) SHALL use the same unified day availability panel, hour-blocking separation, active appointment/hold conflict warnings, and dynamic `business_config/shop.bookingDays` window as the barber profile, persisting changes through authorized Cloud Functions with `adminLog` audit records.

#### Scenario: Consistencia de disponibilidad diaria y horario especial en Admin
- **WHEN** un administrador gestiona la disponibilidad de un barbero en `/admin/barberos/:barberId`
- **THEN** la pestaña de servicios MUST mostrar el mismo panel unificado (`Trabajar este día`, resumen del horario, acordeón `Cambiar horario`, barra contextual de hora y botón `Bloqueos recurrentes`) y la misma ventana `shop.bookingDays` que `/barbero/perfil`
- **AND** toda mutación de `blockedDates` o `extraDays` ejecutada por el admin MUST quedar registrada en `adminLog`

### Requirement: Horario inicial al asignar barbero y edición semanal en Admin
When an admin assigns a new barber (`assignBarber`), the system SHALL initialize `schedule` from `business_config/shop.schedule` instead of `null`, and `AdminBarberServicesTab` SHALL expose the same **"Mi horario semanal"** sheet with `adminLog` auditing.

#### Scenario: Alta de barbero con horario del negocio
- **WHEN** el admin crea o asigna un barbero nuevo con `assignBarber`
- **THEN** el documento `barbers/{barberId}` MUST crearse con el `schedule` vigente de `business_config/shop` (o el horario estándar Lun–Sáb si no existe) en lugar de `schedule: null`

#### Scenario: Edición del horario semanal del barbero desde Admin
- **WHEN** el admin abre **"Mi horario semanal"** en `/admin/barberos/:barberId` y guarda cambios
- **THEN** `setWeeklySchedule` MUST autorizar al admin, actualizar `schedule` y registrar la acción en `adminLog`

### Requirement: Grilla de ocupación dinámica en Resumen · Demanda
The Admin demand `OccupancyGrid` SHALL derive its hour rows dynamically from the effective working hours (including `extraDays`) of active barbers in the queried period instead of a fixed `09:00–20:00` range.

#### Scenario: Horas fuera de 09:00–20:00 en la grilla de ocupación
- **WHEN** un barbero atiende a las `08:00` o `21:00` (por su `schedule` o `extraDays`) dentro del periodo consultado
- **THEN** `getAdminDemand` y `OccupancyGrid` MUST incluir esas filas horarias y mostrar el rango real en el encabezado

### Requirement: Lista de clientes del panel
El panel SHALL mostrar en `/admin/usuarios` a los clientes con los totales, la búsqueda y los filtros que calcula la Cloud Function `getAdminClients` (solo admin, solo lectura) desde el índice `adminClients`, que mantiene el servidor. Un cliente es toda cuenta de Firebase Auth sin el rol `barber`, tenga o no perfil en `users`. Las fechas usan la hora de Bolivia.

#### Scenario: Totales
- **WHEN** el admin abre `/admin/usuarios`
- **THEN** MUST ver **Total** (cantidad de clientes), **Nuevos mes** (clientes creados en el mes actual, con "+") y **Vuelven** (de los clientes con al menos 1 corte, el % con 2 o más cortes, redondeado; "—" si ninguno tiene cortes)
- **AND** un corte MUST ser una cita del cliente en estado `completed`

#### Scenario: Buscar
- **WHEN** el admin escribe en "Buscar nombre, correo, +591 o #GZ…"
- **THEN** la lista MUST mostrar solo los clientes cuyo nombre o correo, o alguna de sus palabras, empieza por el texto (sin distinguir mayúsculas ni tildes), cuyo celular empieza por los dígitos escritos (con o sin el código de país), o cuyo código `#GZ-` coincide (con o sin "#GZ-")
- **AND** la búsqueda MUST hacerse en el servidor y MUST combinarse con el filtro elegido

#### Scenario: Filtros
- **WHEN** el admin elige **Todos**, **Frecuentes** o **Con premio**
- **THEN** Todos MUST mostrar a todos los clientes, Frecuentes a los que tienen 3 o más cortes y Con premio a los que tienen al menos un servicio gratis disponible (`rewards` con `status: available` y sin vencer)

#### Scenario: Tarjeta del cliente
- **WHEN** se muestra un cliente en la lista
- **THEN** MUST ver sus iniciales, nombre, código `#GZ-` y celular, una línea "N cortes · N Bs · S/C sellos" y "Ver ficha"
- **AND** Gastado (Bs) MUST ser la suma del `price` de sus citas completadas; los adelantos perdidos NO SHALL sumar
- **AND** si tiene canceladas, la línea MUST decir "N cancel." en lugar de los sellos
- **AND** MUST llevar una sola insignia, en este orden de prioridad: **Perfil incompleto** (sin documento en `users`), **N gratis** (premios disponibles), **N canc.** (canceladas), **Nuevo** (creado en el mes actual) y **S/C sellos**
- **AND** S/C MUST usar los sellos actuales del cliente (`loyalty.stamps`, 0 si falta) y los cortes necesarios de `business_config/loyalty` (5 por defecto)

#### Scenario: Canceladas
- **WHEN** se cuentan las canceladas de un cliente
- **THEN** MUST contar solo sus citas `cancelled` que canceló el propio cliente
- **AND** NO SHALL contar las liberadas al salir del pago (`cancellation.released`), las canceladas por el barbero (`cancellation.by: 'barber'`), las expiradas ni las inasistencias

#### Scenario: Perfil incompleto
- **WHEN** una cuenta de cliente no tiene documento en `users`
- **THEN** MUST aparecer con el nombre y el correo de Firebase Auth (o "Sin nombre"), sin código ni celular, y con la insignia Perfil incompleto

#### Scenario: Orden y paginación
- **WHEN** hay más clientes de los que caben en una página
- **THEN** `getAdminClients` MUST devolver páginas de 20 ordenadas por última cita completada (más reciente primero; los que no tienen cortes al final, por fecha de alta más reciente)
- **AND** la pantalla MUST mostrar "Ver más" hasta llegar al final
- **AND** cada página, filtro o búsqueda MUST leer en Firestore solo la página pedida (con un cursor) y los totales con consultas de conteo, sin leer todas las cuentas, perfiles, citas ni premios

#### Scenario: Caché de la lista
- **WHEN** el admin vuelve a Usuarios o repite un filtro, una búsqueda o una página que ya pidió en la misma sesión hace menos de 2 minutos
- **THEN** la pantalla MUST mostrar la respuesta guardada sin volver a llamar a `getAdminClients`
- **AND** el botón **Actualizar** y las acciones del panel que cambian clientes MUST invalidar el caché, de modo que la siguiente vista vuelva a pedir al servidor
- **AND** el caché NO SHALL guardarse fuera de la memoria de la pestaña ni sobrevivir al cierre de sesión

#### Scenario: Carga, vacío, error y acceso
- **WHEN** la lista está cargando, la búsqueda o el filtro no tienen resultados, o la función falla
- **THEN** MUST mostrar un esqueleto, "No hay clientes que coincidan" o un error con "Reintentar"
- **AND** un usuario sin acceso admin que llame a `getAdminClients` MUST recibir `permission-denied`

#### Scenario: Índice de clientes al día
- **WHEN** se crea o borra una cuenta, cambia un perfil, una cita del cliente cambia de estado o cambian sus premios
- **THEN** el servidor MUST recalcular la fila del cliente en `adminClients` (datos, contadores, premios vigentes y claves de búsqueda) de forma idempotente
- **AND** un premio que vence MUST dejar de contar como mínimo al día siguiente, y asignar o quitar el rol de barbero MUST sacar o devolver al cliente de la lista
- **AND** `adminClients` NO SHALL ser legible ni escribible desde la app

#### Scenario: Clientes existentes
- **WHEN** se despliega este cambio en un proyecto con clientes
- **THEN** el script de carga MUST crear sus filas leyendo cuentas, perfiles, citas y premios sin modificar ni borrar esos datos
- **AND** MUST mostrar primero un resumen sin escribir y, en producción, pedir confirmación

### Requirement: Ficha del cliente
El panel SHALL abrir, al tocar "Ver ficha", una hoja con la ficha del cliente que devuelve la Cloud Function `getAdminClient({ uid })`, que solo responde a usuarios con acceso admin y no escribe nada.

#### Scenario: Cabecera y contacto
- **WHEN** el admin toca "Ver ficha"
- **THEN** MUST ver las iniciales, el nombre, el código `#GZ-`, el proveedor (**Google** o **Correo**), "Desde <mes año>" según la fecha de alta, el celular y el correo
- **AND** MUST ver **Cortes**, **Gastado** (Bs) y **Canceladas** con las mismas reglas de la lista

#### Scenario: Tarjeta Grizzly
- **WHEN** se muestra la ficha
- **THEN** MUST ver "Tarjeta Grizzly (S/C sellos)" con C círculos, S de ellos llenos, y una insignia "N gratis" si tiene premios disponibles

#### Scenario: Ficha técnica de corte
- **WHEN** el cliente tiene datos en `haircutProfile`
- **THEN** MUST verlos como "Estilo: … · Laterales: … · Barba: … · Acabado: …", solo con los campos que tenga
- **AND** si no tiene ninguno MUST decir "Sin ficha técnica"

#### Scenario: Últimas citas
- **WHEN** se muestra la ficha
- **THEN** MUST ver "Últimas citas (N)", donde N cuenta sus citas `confirmed`, `payment_review`, `completed`, `no_show` y las `cancelled` que no fueron liberadas al salir del pago
- **AND** MUST listar las 10 más recientes con fecha, servicio, barbero, precio, estado y la calificación en estrellas si la tiene
- **AND** sin citas MUST decir "Todavía no tiene citas"

#### Scenario: Cliente con perfil incompleto
- **WHEN** el admin abre la ficha de una cuenta sin documento en `users`
- **THEN** MUST ver el nombre y correo de Firebase Auth, el proveedor, la fecha de alta y el aviso "Todavía no completó su perfil", sin celular, código, Tarjeta Grizzly ni ficha técnica

#### Scenario: Cerrar, error y acceso
- **WHEN** el admin toca "Cerrar ficha" o fuera de la hoja
- **THEN** la hoja MUST cerrarse y volver a la lista sin perder la búsqueda ni el filtro
- **AND** si la función falla MUST mostrar un error con "Reintentar"; un `uid` que no existe o es de un barbero MUST mostrar "No encontramos a este cliente"
- **AND** un usuario sin acceso admin que llame a `getAdminClient` MUST recibir `permission-denied`

### Requirement: Agregados diarios de citas del panel
Resumen · Caja (`getAdminSummary`), Resumen · Conversión (`getAdminConversion`) y la lista de Barberos (`listAdminBarbers`) SHALL leer los días anteriores a hoy (hora de Bolivia) desde el agregado `metrics_daily/{YYYY-MM-DD}.bookings`, que escribe solo el servidor, y MUST calcular en vivo, desde sus citas, solo hoy y los días futuros del rango. Las cifras MUST ser las mismas que da el cálculo sobre todas las citas del rango.

#### Scenario: Día cerrado con agregado
- **WHEN** el rango consultado incluye un día anterior a hoy que tiene `bookings` en `metrics_daily`
- **THEN** la función MUST usar ese agregado y MUST NOT leer las citas de ese día

#### Scenario: Día cerrado sin agregado
- **WHEN** a un día anterior a hoy le falta `bookings`
- **THEN** la función MUST leer las citas de ese día (agrupando días seguidos en una sola consulta) y usarlas igual que hoy

#### Scenario: Contenido del agregado
- **WHEN** el servidor escribe el agregado de un día
- **THEN** MUST guardar solo totales, sin datos personales: cortes cobrados, ingresos, cobrado por QR y en efectivo, walk-ins, cortes e ingresos por barbero (con su nombre), canceladas sin liberar, no-show, pagos QR confirmados, sin pagar y vencidos, cancelaciones por quién y por motivo, y citas válidas
- **AND** MUST escribirlo solo en el campo `bookings`, sin modificar los contadores del embudo del mismo documento

#### Scenario: Cierre y correcciones
- **WHEN** pasa la medianoche en hora de Bolivia
- **THEN** el servidor MUST escribir el agregado de ayer y rehacer el de los 7 días anteriores
- **WHEN** cambia una cita cuyo día (antes o después del cambio) es anterior a hoy
- **THEN** el servidor MUST recalcular el agregado de ese día
- **AND** un cambio en una cita de hoy o futura MUST NOT escribir agregados

#### Scenario: Mismas cifras
- **WHEN** se comparan Caja, Conversión y los cortes e ingresos del mes de Barberos con el cálculo sobre todas las citas, para el mismo período
- **THEN** MUST dar los mismos números

### Requirement: Lecturas acotadas al quitar el rol de barbero
La vista previa (`previewRemoveBarber`) y la quita (`removeBarberInDb`) SHALL leer los horarios (`slots`) solo de los días en que el barbero quitado tiene citas por reasignar, y MUST NOT leer todos los horarios futuros. El plan de reasignación MUST ser el mismo.

#### Scenario: Barbero con citas futuras
- **WHEN** el admin quita a un barbero con citas futuras en algunos días
- **THEN** el sistema MUST leer solo los horarios de esos días, de todos los barberos, y armar el mismo plan que antes

#### Scenario: Barbero sin citas futuras
- **WHEN** el barbero no tiene citas por reasignar
- **THEN** el sistema MUST NOT leer horarios
