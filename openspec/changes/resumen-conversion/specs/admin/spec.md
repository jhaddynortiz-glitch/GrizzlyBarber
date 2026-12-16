## ADDED Requirements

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
