## ADDED Requirements

### Requirement: Lista de clientes del panel
El panel SHALL mostrar en `/admin/usuarios` a los clientes con los totales, la búsqueda y los filtros que calcula la Cloud Function `getAdminClients`, que solo responde a usuarios con acceso admin y no escribe nada. Un cliente es toda cuenta de Firebase Auth que no tiene el rol `barber`; las cuentas con perfil en `users` y las que aún no lo completaron cuentan por igual. Las fechas usan la hora de Bolivia.

#### Scenario: Totales
- **WHEN** el admin abre `/admin/usuarios`
- **THEN** MUST ver **Total** (cantidad de clientes), **Nuevos mes** (clientes creados en el mes actual, con "+") y **Vuelven** (de los clientes con al menos 1 corte, el % con 2 o más cortes, redondeado; "—" si ninguno tiene cortes)
- **AND** un corte MUST ser una cita del cliente en estado `completed`

#### Scenario: Buscar
- **WHEN** el admin escribe en "Buscar nombre, correo, +591 o #GZ…"
- **THEN** la lista MUST mostrar solo los clientes cuyo nombre o correo contiene el texto (sin distinguir mayúsculas ni tildes), cuyo celular contiene los dígitos escritos, o cuyo código `#GZ-` coincide (con o sin "#GZ-")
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

#### Scenario: Carga, vacío, error y acceso
- **WHEN** la lista está cargando, la búsqueda o el filtro no tienen resultados, o la función falla
- **THEN** MUST mostrar un esqueleto, "No hay clientes que coincidan" o un error con "Reintentar"
- **AND** un usuario sin acceso admin que llame a `getAdminClients` MUST recibir `permission-denied`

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
