## ADDED Requirements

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
