# citas-cliente Specification

## Purpose
Gestión de las citas del cliente: próximas, completadas y canceladas, y valoración del servicio. La cancelación está definida en la spec `reservas`. Fuente: `docs/producto.md` §4.2 y §5.5.

## Requirements

### Requirement: Mis Citas por pestañas
The client SHALL see their appointments in three tabs: Upcoming, Completed and Cancelled. The selected tab SHALL be reflected in the URL so it can be linked and survives a reload.

#### Scenario: Próximas
- **WHEN** el cliente abre la pestaña "Próximas"
- **THEN** el sistema MUST mostrar sus citas `confirmed` futuras ordenadas por fecha, con cuenta regresiva, barbero, servicio, dirección con "Ver mapa" y desglose de total, adelanto y saldo en caja
- **AND** cada cita MUST ofrecer "Cancelar cita"

#### Scenario: Completadas
- **WHEN** el cliente abre la pestaña "Completadas"
- **THEN** el sistema MUST mostrar sus citas `completed`, de la más reciente a la más antigua, con su valoración o el botón "Valorar corte"

#### Scenario: Canceladas
- **WHEN** el cliente abre la pestaña "Canceladas"
- **THEN** el sistema MUST mostrar sus citas `cancelled`, `expired` y `no_show` con el motivo y el estado del adelanto (devuelto o perdido)
- **AND** MUST ordenarlas de la más reciente a la más antigua, con una etiqueta "Cancelada", "Tiempo agotado" o "No asistió"

#### Scenario: Estado del adelanto en canceladas
- **WHEN** una cita cancelada tiene el adelanto `refund_pending`, `refunded` o `forfeited`, o expiró sin pago
- **THEN** el sistema MUST mostrar "Devolución en proceso", "Adelanto devuelto", "Adelanto perdido" o "Sin cobro" respectivamente, con el monto cuando corresponda

#### Scenario: Motivo y anticipación
- **WHEN** la cita fue cancelada por el cliente
- **THEN** el sistema MUST mostrar el motivo y las horas de anticipación con que se canceló

#### Scenario: Sin citas
- **WHEN** una pestaña no tiene citas
- **THEN** el sistema MUST mostrar un estado vacío con acceso a "Reservar"

#### Scenario: Cuenta regresiva
- **WHEN** una cita próxima empieza en más de un día, mañana, hoy o ya está en curso
- **THEN** el sistema MUST mostrar "En N días", "Mañana", "Hoy en N h" / "Hoy en N min" o "En curso" respectivamente

#### Scenario: Cita que termina
- **WHEN** la hora de fin de una cita próxima pasa mientras el cliente mira la lista
- **THEN** la cita MUST dejar de mostrarse en "Próximas"

#### Scenario: Pestaña en la URL
- **WHEN** el cliente abre `/citas?tab=canceladas`
- **THEN** el sistema MUST mostrar la pestaña "Canceladas" seleccionada

### Requirement: Próximo turno en el Inicio
The client home SHALL show the next confirmed appointment, if any, only to signed-in clients.

#### Scenario: Cliente con turno
- **WHEN** el cliente tiene una cita confirmada futura
- **THEN** el Inicio MUST mostrar la tarjeta "Tu próximo turno confirmado" con servicio, barbero, fecha, hora y precio
- **AND** "Ver detalles" MUST llevar a Mis Citas

#### Scenario: Cliente sin turno
- **WHEN** el cliente no tiene citas confirmadas futuras
- **THEN** el Inicio MUST mostrar un estado vacío con acceso a "Reservar"

#### Scenario: Turno ya pasado
- **WHEN** la hora de fin de una cita confirmada ya pasó
- **THEN** esa cita MUST NOT mostrarse como próximo turno

#### Scenario: Visitante
- **WHEN** no hay sesión
- **THEN** el Inicio MUST NOT mostrar la tarjeta de próximo turno

### Requirement: Valoración del servicio
The client SHALL be able to rate each completed appointment once, with 1 to 5 stars, optional highlight chips from a fixed list and an optional comment of up to 300 characters. The rating SHALL be stored by the server, which recalculates the barber's average rating and rating count.

#### Scenario: Valorar
- **WHEN** el cliente envía una valoración de una cita completada
- **THEN** el sistema MUST guardarla en la cita y recalcular el rating promedio del barbero en el servidor

#### Scenario: Valoración repetida
- **WHEN** el cliente intenta valorar de nuevo una cita ya valorada
- **THEN** el sistema MUST rechazarlo

#### Scenario: Cita no completada
- **WHEN** el cliente intenta valorar una cita que no está `completed`
- **THEN** el sistema MUST rechazarlo

#### Scenario: Estrellas obligatorias
- **WHEN** el cliente intenta enviar sin elegir estrellas
- **THEN** el sistema MUST impedirlo

#### Scenario: Cita ajena
- **WHEN** un usuario intenta valorar una cita que no es suya
- **THEN** el servidor MUST rechazarlo

#### Scenario: Datos inválidos
- **WHEN** la valoración trae estrellas fuera de 1–5, opciones fuera de la lista o un comentario de más de 300 caracteres
- **THEN** el servidor MUST rechazarla sin guardar nada

### Requirement: Privacidad de las citas
A client SHALL only read their own appointments.

#### Scenario: Acceso a citas ajenas
- **WHEN** un cliente intenta leer una cita de otro cliente
- **THEN** Firestore MUST rechazar la lectura

### Requirement: Cita liberada por el cliente
An appointment the client released by leaving the payment step SHALL appear in the Cancelled tab as "Liberada por ti", without deposit charge.

#### Scenario: Cita liberada en Canceladas
- **WHEN** el cliente abre la pestaña "Canceladas" y tiene una cita que liberó al salir del paso 4
- **THEN** el sistema MUST mostrarla con el estado "Liberada por ti" y "Sin cobro"
- **AND** MUST NOT mostrar la anticipación de la cancelación

### Requirement: Mis Citas · Completadas
The Completed tab SHALL list the client's completed appointments from most recent to oldest, each with service, barber, date and time, total paid, and either its rating or a "Valorar corte" action.

#### Scenario: Cita sin valorar
- **WHEN** una cita completada no tiene valoración
- **THEN** el sistema MUST mostrar "Valorar corte"

#### Scenario: Cita valorada
- **WHEN** una cita completada ya fue valorada
- **THEN** el sistema MUST mostrar sus estrellas, lo destacado y el comentario, sin "Valorar corte"

### Requirement: Cita pendiente hasta su cierre

A confirmed appointment SHALL stay in the client's "Próximas" tab until the barber completes or cancels it, even after its time has passed; the client MUST NOT be offered to cancel once the start time is reached.

#### Scenario: Cita cuya hora ya pasó
- **WHEN** termina la duración de una cita confirmada y el barbero aún no la cierra
- **THEN** la cita sigue en "Próximas" con el estado "Esperando cierre del barbero"

#### Scenario: Llega la hora de la cita
- **WHEN** se alcanza la hora de inicio de la cita
- **THEN** desaparece el botón "Cancelar cita" y se muestra que el barbero la cerrará

#### Scenario: El barbero la cierra
- **WHEN** el barbero finaliza o cancela la cita
- **THEN** sale de "Próximas" y aparece en "Completadas" o "Canceladas"

### Requirement: Próximo turno en Inicio solo con turno confirmado

The home screen SHALL show the "Tu Próximo Turno Confirmado" section only when the signed-in client has a confirmed appointment; otherwise the whole section MUST be hidden.

#### Scenario: Cliente con turno
- **WHEN** el cliente tiene un turno confirmado
- **THEN** Inicio muestra la sección con los datos del turno

#### Scenario: Cliente sin turno
- **WHEN** el cliente no tiene turnos confirmados
- **THEN** la sección no aparece, ni su título ni un estado vacío

### Requirement: Reseñas públicas

When a client rates a completed appointment, the system SHALL publish a review with the stars, highlights, comment, barber, service and an abbreviated client name, and MUST NOT expose the client's full name, phone or email; reviews MUST be readable by anyone, and only the server can write them.

#### Scenario: Reseñas en el Inicio
- **WHEN** un visitante abre el Inicio y existen reseñas
- **THEN** ve el promedio general y las 6 reseñas más recientes con el nombre abreviado del cliente

#### Scenario: Reseñas de un barbero en el paso 2
- **WHEN** el cliente toca "Ver reseñas" de un barbero en el paso 2
- **THEN** ve las 10 reseñas más recientes de ese barbero

#### Scenario: Sin reseñas
- **WHEN** todavía no hay reseñas
- **THEN** el Inicio no muestra la sección

### Requirement: Visualización de descuento de cupón en Mis Citas
Appointment cards in `/citas` SHALL display the applied coupon badge/summary and the real net total and remaining balance (`price - depositAmount`) when a discount coupon was applied.

#### Scenario: Ver cita con cupón de descuento en Mis Citas
- **WHEN** el cliente consulta una cita que tiene un cupón de descuento aplicado
- **THEN** la tarjeta MUST mostrar el código/etiqueta del cupón y el desglose con el precio final tras el descuento y el saldo restante
