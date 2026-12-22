## ADDED Requirements

### Requirement: Reservas del panel
The admin panel SHALL show at `/admin/reservas` the appointments of every barber, read on the server by the admin-only Cloud Function `getAdminBookings`, with a search box, the filters Incidencias, Todas, Canceladas and No-show, and a paginated list from the most recent day and hour. Appointments still `awaiting_payment` or `expired` MUST NOT be listed.

#### Scenario: Abrir Reservas
- **WHEN** el admin abre `/admin/reservas`
- **THEN** MUST ver el título, el buscador, los filtros con Incidencias seleccionado y su conteo, y las citas de ese filtro
- **AND** Incidencias MUST incluir las citas en `payment_review` y las que tienen `depositStatus: 'refund_pending'`
- **AND** si no hay incidencias MUST mostrar un estado vacío ("Sin incidencias pendientes")

#### Scenario: Filtrar
- **WHEN** el admin elige Todas, Canceladas o No-show
- **THEN** la lista MUST mostrar todas las citas listables, solo las `cancelled` o solo las `no_show`, de cualquier barbero

#### Scenario: Buscar
- **WHEN** el admin escribe un código (`#GB-ABCDE`, con o sin `#GB-`), parte del nombre del cliente o del barbero
- **THEN** la lista MUST mostrar solo las citas del filtro elegido que coinciden, sin importar tildes ni mayúsculas

#### Scenario: Tarjeta de la cita
- **WHEN** se muestra una cita
- **THEN** la tarjeta MUST mostrar código, día y hora, servicio, precio, adelanto con su estado, cupón si lo tiene, cliente, barbero y estado
- **AND** si está "Por verificar" MUST mostrar lo informado por el cliente y el enlace a su comprobante
- **AND** si está cancelada MUST mostrar el motivo y quién canceló

#### Scenario: Paginación
- **WHEN** hay más citas que las de una página
- **THEN** MUST mostrar "Ver más", que carga la página siguiente sin repetir citas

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
The Caja tab of the admin Resumen SHALL show an "Acciones pendientes" block with the number of payments awaiting verification and of pending refunds, computed on the server, linking to Reservas with the Incidencias filter. When there are none it MUST say so.

#### Scenario: Hay incidencias
- **WHEN** el admin abre Resumen · Caja y hay pagos por verificar o devoluciones pendientes
- **THEN** MUST ver cuántos hay de cada tipo y un enlace "Ver en Reservas" que abre `/admin/reservas` con Incidencias

#### Scenario: Sin incidencias
- **WHEN** no hay pagos por verificar ni devoluciones pendientes
- **THEN** el bloque MUST indicar "Sin acciones pendientes"
