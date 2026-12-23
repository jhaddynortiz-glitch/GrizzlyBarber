# reservas Specification

## Purpose
Flujo de reserva del cliente en 4 pasos con bloques de 1 hora, retención del horario y adelanto fijo. Fuente: `docs/producto.md` §4.2, §5.2, §6.1, §6.3 y §6.4.

## Requirements

### Requirement: Flujo de 4 pasos
The booking flow SHALL consist of: (1) service, (2) barber, (3) day and time block, (4) deposit payment, with a step indicator. The booking in progress SHALL survive a page reload during the session. Steps 1 to 3 SHALL work without a session; the system SHALL ask the visitor to sign in (and complete the profile) only when moving to step 4, keeping the selection.

#### Scenario: Avance entre pasos
- **WHEN** el cliente completa la selección de un paso y pulsa "Continuar"
- **THEN** el sistema MUST avanzar al siguiente paso conservando las selecciones anteriores
- **AND** "Continuar" MUST estar deshabilitado mientras no haya selección

#### Scenario: Volver atrás
- **WHEN** el cliente vuelve a un paso anterior y cambia su elección
- **THEN** el sistema MUST descartar las selecciones posteriores que dependan de ella

#### Scenario: Recargar la página
- **WHEN** el cliente recarga la página en medio de la reserva
- **THEN** el sistema MUST conservar las selecciones ya hechas

#### Scenario: Entrar con un servicio elegido
- **WHEN** el cliente llega al paso 1 con un servicio elegido desde el Inicio
- **THEN** ese servicio MUST aparecer seleccionado si está activo y ofrecido por algún barbero activo

#### Scenario: Entrar con un barbero elegido
- **WHEN** el cliente llega al paso 1 con un barbero elegido desde el Inicio
- **THEN** el paso 1 MUST listar solo los servicios que ese barbero ofrece, con el precio de ese barbero
- **AND** el cliente MUST poder quitar ese filtro para ver todos los servicios

#### Scenario: Elección inválida
- **WHEN** el servicio o barbero recibido no existe o está inactivo
- **THEN** el sistema MUST ignorarlo y mostrar la lista completa sin selección

#### Scenario: Elegir sin sesión
- **WHEN** un visitante sin sesión recorre los pasos 1, 2 y 3
- **THEN** el sistema MUST mostrar servicios, barberos, precios, días y horarios disponibles igual que a un cliente
- **AND** NO SHALL crear la cita ni retener el horario antes del paso 4

#### Scenario: Iniciar sesión antes del pago
- **WHEN** un visitante sin sesión pulsa "Continuar" en el paso 3
- **THEN** el sistema MUST llevarlo a iniciar sesión o registrarse y, al terminar (y completar su perfil si falta), MUST volver a `/reservar/pago`
- **AND** el servicio, barbero, fecha, hora y cupón elegidos MUST conservarse

### Requirement: Ventana de reserva y bloques
Bookable days SHALL be today and the next 9 days (10 days in total by default); each day SHALL be divided into 1-hour blocks within the barber's shift, and each appointment MUST occupy exactly one block. Block start times SHALL be 09:00–13:00 for the morning shift and 14:00–20:00 for the afternoon shift. Today's block that has already started SHALL only be bookable via "Reservar ahora" during its first 15 minutes (up to `mm:14:59` Bolivia time, UTC−4).

#### Scenario: Días disponibles
- **WHEN** el cliente llega al paso 3
- **THEN** el sistema MUST mostrar hoy y los 9 días siguientes (10 días en total), con la cantidad de bloques libres de cada día
- **AND** MUST mostrar sin cupos los días no laborables o bloqueados del barbero

#### Scenario: Bloques de hoy
- **WHEN** el cliente elige el día de hoy y existe un bloque libre cuya hora ya empezó
- **THEN** si la hora actual en Bolivia (UTC−4) es menor o igual a `HH:14:59` (por ejemplo, `12:14:59` para el bloque de `12:00`), el sistema MUST ofrecer ese bloque mediante "Reservar ahora"
- **AND** a partir de `HH:15:00` (por ejemplo, `12:15:00`) el sistema MUST ocultar "Reservar ahora" para ese bloque y mostrarlo como pasado/deshabilitado en la grilla

#### Scenario: Bloque ocupado
- **WHEN** un bloque tiene una cita `awaiting_payment`, `confirmed` o un walk-in
- **THEN** el bloque MUST mostrarse como no disponible

#### Scenario: Bloques por turno
- **WHEN** el barbero trabaja en el turno de tarde
- **THEN** los bloques del día MUST empezar a las 14:00, 15:00, 16:00, 17:00, 18:00, 19:00 y 20:00

### Requirement: Retención del horario y no solapamiento
When entering step 4 the system SHALL create the appointment in `awaiting_payment`, holding the block for 10 minutes; two appointments MUST NOT occupy the same block of the same barber. The payment deadline of the appointment and the hold of the block MUST be the same instant, calculated server-side. The appointment and the hold SHALL be created only by the server; clients MUST NOT create or modify appointments directly.

#### Scenario: Dos clientes eligen el mismo bloque
- **WHEN** dos clientes intentan reservar el mismo bloque del mismo barbero al mismo tiempo
- **THEN** solo uno MUST obtener la reserva
- **AND** el otro MUST recibir un aviso y volver a elegir horario

#### Scenario: Plazo de 10 minutos
- **WHEN** el cliente entra al paso 4 y se crea la cita
- **THEN** el plazo de pago y la retención del bloque MUST vencer 10 minutos después de la creación
- **AND** la cuenta regresiva del paso 4 MUST partir de 10:00

#### Scenario: Vence el tiempo de pago
- **WHEN** pasan 10 minutos sin que el cliente informe el pago
- **THEN** la cita MUST pasar a `expired` y el bloque MUST liberarse

#### Scenario: Pago informado antes de vencer
- **WHEN** el cliente informa el pago y la cita pasa a `payment_review` antes de que venzan los 10 minutos
- **THEN** la cita MUST NOT vencer por tiempo y el bloque MUST seguir ocupado

#### Scenario: Cliente escribe una cita directamente
- **WHEN** la app intenta crear o modificar un documento de `appointments`
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Validación en el servidor
- **WHEN** la solicitud de reserva trae un bloque fuera de la ventana de 10 días, fuera del turno del barbero, que ya terminó o cuyo bloque en curso alcanzó o superó el minuto `15:00` en hora de Bolivia (UTC−4)
- **THEN** el servidor MUST rechazarla sin crear la cita con un mensaje claro para el cliente

#### Scenario: Nueva retención del mismo cliente
- **WHEN** un cliente con una cita `awaiting_payment` crea otra reserva
- **THEN** el servidor MUST expirar la anterior y liberar su bloque

### Requirement: Adelanto fijo
The deposit SHALL be a fixed amount configured by the shop (Bs 10 by default), calculated server-side and never greater than the appointment price. The client's own action MUST NOT confirm the appointment: confirmation MUST come from the barber's verification of the static QR payment, or from an authenticated provider notification if a gateway with notifications is used.

#### Scenario: Monto del adelanto
- **WHEN** el servidor crea la cita
- **THEN** el adelanto MUST ser el monto fijo configurado por la barbería, o Bs 10 si no hay uno válido
- **AND** MUST NOT depender del precio del servicio, salvo que el precio sea menor: en ese caso el adelanto MUST ser igual al precio

#### Scenario: Pago confirmado
- **WHEN** el barbero confirma el pago informado por el cliente (o, con una pasarela con notificaciones, el proveedor notifica el pago dentro del plazo)
- **THEN** la cita MUST pasar a `confirmed`, con `depositStatus: 'paid'` y un código `#GB-XXXXX`
- **AND** el cliente MUST ver el pase de turno

#### Scenario: El cliente pulsa "Ya realicé la transferencia"
- **WHEN** el cliente informa que pagó ("Ya pagué" con el QR estático, o "Ya realicé la transferencia" con el proveedor simulado)
- **THEN** el sistema MUST mostrar que el pago está en verificación y NO SHALL confirmar la cita por esa acción

#### Scenario: Proveedor simulado en desarrollo
- **WHEN** la app corre con el proveedor simulado
- **THEN** MUST existir una forma de simular "pago recibido" y "pago vencido" que no esté disponible en producción

### Requirement: Cancelación por el cliente
A client SHALL be able to cancel a confirmed appointment that has not started, giving a mandatory reason from a fixed list; the deposit is marked for refund if cancelled more than 2 hours before the start, otherwise it is forfeited. In both cases the block SHALL be released. Cancellation SHALL be performed by the server.

#### Scenario: Cancelación con más de 2 horas
- **WHEN** el cliente cancela con más de 2 horas de anticipación
- **THEN** la cita MUST pasar a `cancelled` con `depositStatus: 'refund_pending'` y el bloque MUST liberarse

#### Scenario: Cancelación con 2 horas o menos
- **WHEN** el cliente cancela con 2 horas o menos de anticipación
- **THEN** la cita MUST pasar a `cancelled` con `depositStatus: 'forfeited'`
- **AND** antes de confirmar el sistema MUST advertir que perderá el adelanto
- **AND** el bloque MUST liberarse

#### Scenario: Motivo obligatorio
- **WHEN** el cliente intenta cancelar sin elegir un motivo de la lista ("Llegaré tarde", "Imprevisto personal", "Imprevisto laboral", "Quiero otro servicio")
- **THEN** el sistema MUST impedirlo

#### Scenario: Cita que ya empezó o no confirmada
- **WHEN** el cliente intenta cancelar una cita que ya empezó o que no está `confirmed`
- **THEN** el servidor MUST rechazarlo sin modificar la cita

#### Scenario: Cita ajena
- **WHEN** un usuario intenta cancelar una cita que no es suya
- **THEN** el servidor MUST rechazarlo

#### Scenario: Registro de la cancelación
- **WHEN** se cancela una cita
- **THEN** la cita MUST guardar el motivo, las horas de anticipación y la fecha de cancelación

### Requirement: Liberar el horario al salir del pago
While the appointment is `awaiting_payment`, without a reported payment and with time left, leaving step 4 through in-app navigation SHALL ask the client for confirmation; confirming MUST release the hold server-side before navigating. Leaving the app or the browser MUST NOT release the hold.

#### Scenario: Navegación interna con el horario retenido
- **WHEN** el cliente, en el paso 4 con la cita en `awaiting_payment` y sin pago informado, vuelve a un paso anterior, toca "Volver", usa la flecha atrás del navegador, la navegación inferior o cualquier enlace interno
- **THEN** el sistema MUST mostrar el aviso "Si sales de este paso, perderás el horario reservado" con las acciones "Quedarme" y "Salir y liberar horario"
- **AND** NO SHALL navegar hasta que el cliente elija

#### Scenario: Quedarme
- **WHEN** el cliente elige "Quedarme"
- **THEN** el aviso MUST cerrarse, el cliente MUST seguir en el paso 4 y la cita MUST NOT cambiar

#### Scenario: Salir y liberar horario
- **WHEN** el cliente elige "Salir y liberar horario"
- **THEN** el servidor MUST pasar la cita a `cancelled`, marcada como liberada por el cliente, y MUST liberar sus bloques
- **AND** solo después el sistema MUST navegar a la ruta elegida
- **AND** al volver al paso 3 ese horario MUST mostrarse disponible

#### Scenario: Falla al liberar
- **WHEN** la liberación falla por un error de red o del servidor
- **THEN** el cliente MUST seguir en el paso 4 con un mensaje de error y la opción de reintentar

#### Scenario: Solo el dueño y solo citas en espera de pago
- **WHEN** se pide liberar una cita de otro cliente, o una cita que no está en `awaiting_payment`, o que ya tiene el pago informado
- **THEN** el servidor MUST rechazar la liberación sin cambiar la cita
- **AND** repetir la liberación de una cita ya liberada MUST NOT fallar ni cambiar nada

#### Scenario: Salir de la app o del navegador
- **WHEN** el cliente cambia a la app de su banco u otra app, cambia de pestaña del navegador o bloquea el teléfono
- **THEN** el sistema MUST NOT mostrar el aviso ni liberar el horario
- **AND** al volver, el paso 4 MUST seguir mostrando la cuenta regresiva

#### Scenario: Recargar o cerrar la pestaña
- **WHEN** el cliente recarga o cierra la pestaña con el horario retenido
- **THEN** el navegador MUST mostrar su aviso nativo de salida
- **AND** el horario MUST NOT liberarse en ese momento (vence al cumplirse el plazo)

#### Scenario: Sin horario retenido
- **WHEN** la cita está en `payment_review`, `confirmed` o `expired`, o el plazo ya venció
- **THEN** salir del paso 4 MUST NOT mostrar el aviso ni liberar nada

### Requirement: Paso 4 — Pago del adelanto
Step 4 SHALL show the booking summary, the total and the fixed deposit, the payment QR with a download option, a 10-minute countdown and the "Ya realicé la transferencia" action, and SHALL react live to the appointment status.

#### Scenario: Pantalla de pago
- **WHEN** el servidor creó la cita y la orden
- **THEN** el paso 4 MUST mostrar servicio, barbero, fecha y hora, costo total, el adelanto fijo guardado en la cita, el QR y el tiempo restante

#### Scenario: Ya realicé la transferencia
- **WHEN** el cliente pulsa "Ya realicé la transferencia"
- **THEN** el sistema MUST mostrar "Detectando transferencia" con el monto real del adelanto y esperar la confirmación del servidor

#### Scenario: Cita confirmada
- **WHEN** la cita pasa a `confirmed`
- **THEN** el sistema MUST llevar al cliente al pase de turno y limpiar la reserva en curso

#### Scenario: Tiempo agotado
- **WHEN** el temporizador llega a cero o la cita pasa a `expired`
- **THEN** el sistema MUST avisar que el tiempo terminó y ofrecer elegir otro horario

#### Scenario: Horario tomado al crear la cita
- **WHEN** el servidor responde que el bloque ya está ocupado
- **THEN** el sistema MUST volver al paso 3 con un aviso

#### Scenario: Recargar en el paso 4
- **WHEN** el cliente recarga la página con una cita `awaiting_payment` vigente
- **THEN** el sistema MUST retomar esa cita con su tiempo restante sin crear otra

#### Scenario: Volver al paso 3 con un bloque retenido
- **WHEN** el cliente vuelve al paso 3 mientras su propia cita retiene un bloque
- **THEN** ese bloque MUST mostrarse libre para él

### Requirement: Paso 2 — Selección del barbero
Step 2 SHALL list only the active barbers that offer the chosen service, with photo, name, rating, specialties, shift, and their own price and duration for that service, allowing exactly one selection.

#### Scenario: Barberos del servicio
- **WHEN** el cliente llega al paso 2 con un servicio elegido
- **THEN** el sistema MUST listar solo los barberos activos que ofrecen ese servicio
- **AND** cada barbero MUST mostrar su precio y duración para ese servicio

#### Scenario: Elegir un barbero
- **WHEN** el cliente toca un barbero
- **THEN** ese barbero MUST quedar seleccionado y cualquier otro deseleccionado
- **AND** "Continuar" MUST habilitarse y llevar al paso 3

#### Scenario: Barbero elegido desde el Inicio
- **WHEN** el cliente eligió un barbero en el Inicio y ese barbero ofrece el servicio
- **THEN** el paso 2 MUST mostrarlo seleccionado

#### Scenario: Cambiar de barbero
- **WHEN** el cliente cambia de barbero
- **THEN** el sistema MUST descartar el día y la hora elegidos

#### Scenario: Sin servicio elegido
- **WHEN** el cliente abre el paso 2 sin un servicio elegido o con uno que ya no está disponible
- **THEN** el sistema MUST llevarlo al paso 1

#### Scenario: Barbero sin valoraciones
- **WHEN** un barbero aún no tiene valoraciones
- **THEN** el sistema MUST NOT mostrar su rating

### Requirement: Bloques ocupados públicos
The system SHALL expose occupied blocks in a public `slots` collection without client personal data, with one document per barber, date and start time, so availability can be computed without reading other clients' appointments.

#### Scenario: Lectura sin datos personales
- **WHEN** un cliente consulta la disponibilidad de un barbero
- **THEN** el sistema MUST obtenerla de `slots` sin leer `appointments` de otros clientes
- **AND** los documentos de `slots` MUST NOT contener nombre, celular ni identificador del cliente

#### Scenario: Retención vencida
- **WHEN** un bloque está retenido para pago y su retención ya venció
- **THEN** el bloque MUST considerarse libre

#### Scenario: Escritura desde la app
- **WHEN** la app intenta escribir en `slots` sin una regla que lo habilite
- **THEN** Firestore MUST rechazar la escritura

### Requirement: Paso 3 — Selección de día y hora
Step 3 SHALL let the client pick one of the 5 bookable days and one free 1-hour block of the chosen barber, in 24-hour format, with live availability.

#### Scenario: Elegir día y bloque
- **WHEN** el cliente elige un día con cupos y un bloque libre
- **THEN** el bloque MUST quedar seleccionado y "Continuar" MUST habilitarse y llevar al paso 4

#### Scenario: Selección por defecto
- **WHEN** el cliente llega al paso 3 sin una elección vigente de día y hora
- **THEN** el sistema MUST seleccionar el día de hoy
- **AND** si hoy tiene bloques libres, MUST seleccionar el más cercano; si no, MUST dejar hoy sin horario y "Continuar" deshabilitado

#### Scenario: Volver al paso 3 con una elección vigente
- **WHEN** el cliente vuelve al paso 3 y su día y hora elegidos siguen libres
- **THEN** el sistema MUST conservarlos

#### Scenario: Día sin cupos
- **WHEN** un día no tiene bloques libres
- **THEN** el día MUST mostrarse deshabilitado

#### Scenario: El bloque elegido se ocupa
- **WHEN** el bloque seleccionado pasa a ocupado mientras el cliente está en el paso 3
- **THEN** el sistema MUST deseleccionarlo y avisar al cliente que elija otro horario

#### Scenario: Faltan pasos anteriores
- **WHEN** el cliente abre el paso 3 sin servicio o sin barbero elegido
- **THEN** el sistema MUST llevarlo al paso que falta

### Requirement: Paso 1 — Selección del servicio
Step 1 SHALL list the active services offered by at least one active barber, with photo, name, description and "from" price, allowing exactly one selection.

#### Scenario: Elegir un servicio
- **WHEN** el cliente toca un servicio
- **THEN** ese servicio MUST quedar seleccionado y cualquier otro deseleccionado
- **AND** "Continuar" MUST habilitarse

#### Scenario: Cambiar de servicio
- **WHEN** el cliente cambia el servicio y el barbero elegido no ofrece el nuevo servicio
- **THEN** el sistema MUST descartar el barbero, el día y la hora elegidos

#### Scenario: Error al cargar
- **WHEN** falla la lectura del catálogo
- **THEN** el paso 1 MUST mostrar un mensaje con "Reintentar"

### Requirement: Pase de turno
After the deposit is confirmed, the client SHALL see a booking pass with the booking code, barber and chair, date, time range and duration, the shop address with a map link, and the breakdown of service price, paid deposit and balance to pay at the shop.

#### Scenario: Cita confirmada
- **WHEN** el cliente llega al pase con una cita propia `confirmed`
- **THEN** el sistema MUST mostrar el código `#GB-XXXXX`, barbero, sillón, fecha, horario, duración y dirección con "Ver mapa"
- **AND** MUST mostrar el costo del servicio, el adelanto pagado y el saldo a pagar en el salón (costo − adelanto)

#### Scenario: Cita no confirmada o ajena
- **WHEN** la cita no existe, no es del cliente o aún no está confirmada
- **THEN** el sistema MUST NOT mostrar el pase y MUST ofrecer ir a "Mis Citas"

#### Scenario: Reserva en curso
- **WHEN** el cliente llega al pase
- **THEN** el sistema MUST limpiar la reserva en curso para que una nueva reserva empiece desde el paso 1

#### Scenario: Dirección configurable
- **WHEN** el responsable cambia la dirección en los datos de la barbería
- **THEN** el pase MUST mostrar la nueva dirección sin cambiar el código

### Requirement: Paso 3 — Presentación de días y horarios

El paso 3 SHALL mostrar cada día con su nombre completo, número y cupos libres, marcando el día actual como "HOY", y cada bloque horario en formato 24 h con su estado ("DISPONIBLE" u "OCUPADO"), marcando como "AHORA" el bloque libre más cercano de hoy.

#### Scenario: Día de hoy
- **WHEN** el cliente abre el paso 3
- **THEN** el primer día muestra la etiqueta "HOY" y su cantidad de cupos ("N cupos")

#### Scenario: Estado de los bloques
- **WHEN** el cliente ve los horarios de un día
- **THEN** cada bloque muestra la hora en 24 h y debajo "DISPONIBLE" u "OCUPADO"
- **AND** los ocupados aparecen atenuados, tachados y no se pueden elegir

#### Scenario: Bloque más cercano
- **WHEN** el día visible es hoy y hay bloques libres
- **THEN** el primer bloque libre lleva la etiqueta "AHORA"
- **AND** en otros días ningún bloque lleva esa etiqueta

### Requirement: Reserva de servicios de varios bloques consecutivos
When a selected service offering has a duration greater than 60 minutes (up to 360 minutes), the system SHALL compute the required consecutive 1-hour blocks as `Math.ceil(durationMinutes / 60)` (doubled if combined with a `pair` coupon), show only start times where all consecutive blocks are free within the barber's schedule, and reserve/release all of those blocks atomically via `extraSlots`.

#### Scenario: Disponibilidad para servicio de varios bloques en Paso 3
- **WHEN** el cliente elige un servicio cuya duración con el barbero supera 60 minutos (ej. 120 min = 2 bloques, 150 min = 3 bloques)
- **THEN** el Paso 3 MUST mostrar disponibles únicamente las horas de inicio cuyos bloques consecutivos requeridos están libres, dentro de la jornada del barbero y sin bloqueos recurrentes ni citas activas

#### Scenario: Creación, retención y liberación de múltiples bloques en el servidor
- **WHEN** el cliente confirma el Paso 3 e ingresa al Paso 4 para un servicio de `N` bloques
- **THEN** `createBooking` MUST validar y retener los `N` bloques consecutivos en `slots` y guardar los `N - 1` bloques adicionales en `appointment.extraSlots`
- **AND** si la cita expira, se cancela o se libera el horario, todos sus bloques en `slots` MUST liberarse juntos

#### Scenario: Walk-in con servicio de varios bloques
- **WHEN** el barbero registra un walk-in para un servicio que ocupa más de 1 bloque
- **THEN** el servidor MUST validar que los bloques consecutivos siguientes estén libres y dentro de la jornada, y marcar todos esos bloques en `slots`

### Requirement: Flujo guiado de cupones desde el Paso 1
The client or visitor SHALL enter or pre-apply a coupon code only in Step 1 (`/reservar/servicio` or via `?cupon=CODE`), see an active coupon banner across Steps 1, 2 and 3 with a "Quitar" action, and see non-matching services, barbers, days or hours visually dimmed (`opacity: 0.35`) and disabled. Matching services in Step 1 SHALL display the original price struck through next to the discounted price.

#### Scenario: Aplicar cupón en Paso 1 y filtrar Pasos 1, 2 y 3
- **WHEN** el cliente ingresa o llega con `?cupon=CODE` en el Paso 1 y el cupón es válido
- **THEN** Pasos 1, 2 y 3 MUST mostrar el banner superior con código, resumen y botón "Quitar"
- **AND** los servicios, barberos, días y horas que no cumplen las restricciones del cupón MUST mostrarse atenuados y deshabilitados

#### Scenario: Validación atómica y devolución de uso
- **WHEN** `createBooking` crea una cita con cupón
- **THEN** MUST validar todas las restricciones contra la fecha y hora de la cita, incrementar `usedCount` atómicamente si tiene `maxUses`, y decrementar `usedCount` si la cita expira, es liberada en Paso 4 o su pago QR es rechazado

#### Scenario: Cupón aplicado sin sesión
- **WHEN** un visitante sin sesión ingresa o llega con `?cupon=CODE` en el Paso 1
- **THEN** el sistema MUST validar el cupón sin el límite de usos por cliente y aplicarlo si es válido
- **AND** el límite por cliente MUST verificarse al crear la cita en el paso 4, ya con sesión
- **AND** un barbero NO SHALL poder validar cupones
