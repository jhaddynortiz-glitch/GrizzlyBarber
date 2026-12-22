## MODIFIED Requirements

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

#### Scenario: Elegir el flujo de verificación QR
- **WHEN** el admin elige "Manual · Comprobante" o "Automático · API" en **Flujo de verificación QR** y guarda
- **THEN** `updateBusinessConfig` MUST guardar `qrVerificationMode` (`manual` o `auto`) en `business_config/shop` y registrarlo en `adminLog`
- **AND** si el proyecto no tiene proveedor automático MUST rechazar `auto` con "El cobro automático todavía no está disponible." sin modificar nada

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

### Requirement: Reservas del panel
The admin panel SHALL show at `/admin/reservas` the appointments of every barber, read on the server by the admin-only Cloud Function `getAdminBookings`, with a search box, the filters Incidencias, Todas, Canceladas and No-show, and a paginated list from the most recent day and hour. Appointments still `awaiting_payment`, and `expired` ones without a late payment to refund, MUST NOT be listed.

#### Scenario: Abrir Reservas
- **WHEN** el admin abre `/admin/reservas`
- **THEN** MUST ver el título, el buscador, los filtros con Incidencias seleccionado y su conteo, y las citas de ese filtro
- **AND** Incidencias MUST incluir las citas en `payment_review` y las que tienen `depositStatus: 'refund_pending'`
- **AND** Incidencias MUST incluir las citas vencidas con un pago tardío por devolver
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
