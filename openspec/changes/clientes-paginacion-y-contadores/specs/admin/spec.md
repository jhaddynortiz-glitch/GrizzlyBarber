## MODIFIED Requirements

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
