## MODIFIED Requirements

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
