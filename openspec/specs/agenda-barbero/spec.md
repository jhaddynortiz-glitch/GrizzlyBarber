# agenda-barbero Specification

## Purpose
Agenda diaria del barbero, registro de walk-ins, cobro del saldo y gestión de disponibilidad. Fuente: `docs/producto.md` §4.3, §5.4, §5.6 y §6.3.

## Requirements

### Requirement: Agenda del día
The barber SHALL see their schedule for the selected day (7 previous days, today and the next 9 days by default, starting on today, or a custom date range via date search) as 1-hour blocks within their shift, each showing the appointment or "free", with tabs All, Pending, Finished and Cancelled including counters.

#### Scenario: Ver agenda
- **WHEN** el barbero abre `/barbero/agenda`
- **THEN** el sistema MUST mostrar los bloques del día con cliente, servicio, duración, abono, nota del cliente e indicador de "1ª vez"
- **AND** MUST actualizarse en tiempo real cuando entra, se cancela o expira una cita

#### Scenario: Filtros
- **WHEN** el barbero elige "Todos", "Pendientes", "Finalizado" o "Cancelados"
- **THEN** el sistema MUST mostrar la jornada completa, las citas `confirmed`, las `completed` o las `cancelled` y `no_show` respectivamente
- **AND** cada pestaña MUST mostrar cuántas citas tiene

#### Scenario: Acceso a citas de otro barbero
- **WHEN** un barbero intenta leer citas de otro barbero
- **THEN** Firestore MUST rechazar la lectura

#### Scenario: Selector de día
- **WHEN** el barbero abre la agenda o cambia de día
- **THEN** el sistema MUST mostrar los **7 días anteriores, hoy y los 9 días siguientes** con la cantidad de citas y de bloques libres de cada uno
- **AND** **Hoy** MUST quedar seleccionado por defecto

#### Scenario: Bloque retenido por un pago en curso
- **WHEN** un cliente está pagando el adelanto de un bloque
- **THEN** la agenda MUST mostrar ese bloque como "Reservando…" sin datos de pago

#### Scenario: Primera visita
- **WHEN** el cliente de la cita no tiene citas completadas anteriores
- **THEN** la tarjeta MUST mostrar "1ª vez"

#### Scenario: Búsqueda por rango de fechas
- **WHEN** el barbero pulsa el botón de búsqueda de fechas y selecciona un rango (`Desde` – `Hasta`)
- **THEN** el sistema MUST cargar las citas del barbero en ese rango (hasta 31 días) y mostrar esos días en la tira de agenda
- **AND** MUST ofrecer un botón para limpiar el filtro y volver a la ventana habitual

#### Scenario: Cita pendiente en un día pasado
- **WHEN** el barbero selecciona un día pasado con citas en estado `confirmed`
- **THEN** la agenda MUST mostrar esas citas en "Todos" y "Pendientes" con las acciones **Cobrar / Confirmar** y **No se presentó / Cancelar** habilitadas
- **AND** los bloques pasados MUST NOT mostrar acciones de registrar *walk-in* ni bloquear/desbloquear hora

#### Scenario: Aviso no invasivo de citas pasadas sin cerrar
- **WHEN** existen citas de días anteriores en estado `confirmed` o `payment_review` dentro de la ventana consultada
- **THEN** la agenda MUST mostrar un banner superior no invasivo con la cantidad de citas pendientes de días pasados y un botón **Revisar** que navega al día pasado más antiguo con pendientes en la pestaña **Pendientes**
- **AND** `AgendaDayPicker` MUST marcar visualmente los días pasados que tienen citas sin finalizar (`pend.`)

### Requirement: Registro de walk-in
The barber SHALL be able to register a walk-in client in a free block of today that has not ended, with name, phone (with country code, Bolivia +591 by default) and one of the services they offer; no deposit is charged. The server SHALL validate the phone with the same rule as the client profile, store it in E.164, create the appointment and link it to a registered client when the phone matches.

#### Scenario: Registrar walk-in
- **WHEN** el barbero registra un walk-in en un bloque libre
- **THEN** el sistema MUST crear la cita con `source: 'walk_in'` y `depositStatus: 'waived'`
- **AND** el bloque MUST dejar de estar disponible para reservas

#### Scenario: Bloque ocupado mientras registra
- **WHEN** un cliente reserva ese bloque antes de que el barbero confirme el walk-in
- **THEN** el sistema MUST rechazar el walk-in y avisar al barbero

#### Scenario: Cliente registrado
- **WHEN** el celular del walk-in coincide con el de un cliente registrado
- **THEN** la cita MUST asociarse a ese cliente y, al completarse, MUST sumar un sello a su tarjeta

#### Scenario: Bloque no permitido
- **WHEN** el barbero intenta registrar un walk-in en otro día, en un bloque que ya terminó, fuera de su turno o en un día inactivo
- **THEN** el servidor MUST rechazarlo

#### Scenario: Celular inválido en el servidor
- **WHEN** llega al servidor un walk-in con un celular que no cumple la regla de "Celular con código de país"
- **THEN** el servidor MUST rechazarlo sin crear la cita

### Requirement: Cobro y cierre de la cita
The barber SHALL close an attended appointment by recording the balance payment method ("QR / Banco" or "Pagar en caja"); the appointment then becomes `completed`. Only the assigned barber can close it, and only once its start time has arrived.

#### Scenario: Cobrar saldo
- **WHEN** el barbero confirma el cobro indicando el método de pago
- **THEN** la cita MUST pasar a `completed` con `balancePaymentMethod` registrado
- **AND** el saldo mostrado MUST ser el precio de la cita menos el adelanto pagado

#### Scenario: Cliente no se presentó
- **WHEN** el barbero marca la cita como "no se presentó"
- **THEN** la cita MUST pasar a `no_show` y el adelanto MUST quedar `forfeited`

#### Scenario: Antes de la hora
- **WHEN** el barbero intenta cobrar o marcar inasistencia antes de la hora de inicio
- **THEN** el sistema MUST impedirlo e indicar desde qué hora estará disponible

#### Scenario: Cita de otro barbero
- **WHEN** un barbero intenta cerrar una cita que no es suya
- **THEN** el servidor MUST rechazarlo

#### Scenario: Cita no confirmada
- **WHEN** el barbero intenta cerrar una cita que no está `confirmed`
- **THEN** el servidor MUST rechazarlo sin modificarla

### Requirement: Disponibilidad del barbero
The barber SHALL manage their shift (morning 09:00–14:00 or afternoon 14:00–21:00), working weekdays and blocked dates; changes MUST NOT cancel existing confirmed appointments.

#### Scenario: Bloquear un día
- **WHEN** el barbero bloquea una fecha sin citas confirmadas
- **THEN** esa fecha MUST dejar de ofrecer bloques a los clientes

#### Scenario: Bloquear un día con citas
- **WHEN** el barbero intenta bloquear una fecha que tiene citas confirmadas
- **THEN** el sistema MUST advertirle y NO SHALL cancelar esas citas automáticamente

### Requirement: Citas liberadas fuera de la agenda
Appointments released by the client before paying SHALL NOT appear in the barber's schedule, and their block SHALL show as free.

#### Scenario: Cliente libera el horario
- **WHEN** un cliente libera su cita al salir del paso 4
- **THEN** la agenda del barbero MUST NOT mostrar esa cita en ninguna pestaña ni en los contadores
- **AND** el bloque MUST mostrarse libre

### Requirement: Bloqueos recurrentes de horas

The barber SHALL be able to block one or more hours of their shift with a reason (e.g. "Almuerzo") on chosen weekdays, repeating every week; blocked hours MUST NOT be offered to clients or accept walk-ins, and existing confirmed appointments MUST be kept.

#### Scenario: Guardar un bloqueo
- **WHEN** el barbero elige el motivo "Almuerzo", lunes a viernes y las 13:00, y guarda
- **THEN** las 13:00 de esos días aparecen OCUPADO en el paso 3 de la reserva
- **AND** la agenda muestra "Bloqueado · Almuerzo" en esos bloques

#### Scenario: Reserva o walk-in en una hora bloqueada
- **WHEN** se intenta reservar o registrar un walk-in en una hora bloqueada por un motivo
- **THEN** el servidor lo rechaza

#### Scenario: Citas existentes
- **WHEN** el bloqueo cubre horas con citas confirmadas futuras
- **THEN** las citas se mantienen y la app avisa cuántas son

#### Scenario: Sin cruces entre motivos
- **WHEN** el barbero intenta bloquear para "Médico" una hora que ya usa "Almuerzo" el mismo día de la semana
- **THEN** la hora aparece OCUPADO en la hoja y el servidor rechaza el cruce

#### Scenario: Eliminar un bloqueo
- **WHEN** el barbero desmarca todas las horas de un motivo y guarda
- **THEN** el motivo se elimina y esas horas vuelven a estar disponibles

### Requirement: Caja y cuentas del barbero

The barber SHALL see their earnings from completed appointments for a chosen day, week or month: total earned, number of cuts, split by payment method (QR / transfer vs cash) and a daily breakdown with the barber's net share, computed with a shop-configurable percentage (default 70 %).

#### Scenario: Totales del periodo
- **WHEN** el barbero abre "Caja" y elige la semana actual
- **THEN** ve el total ganado y el total de cortes de sus citas completadas de esa semana
- **AND** las citas canceladas, no presentadas o pendientes no suman

#### Scenario: Métodos de cobro
- **WHEN** una cita completada tuvo adelanto por QR y saldo cobrado en caja
- **THEN** el adelanto suma en "QR / Transferencia" y el saldo en "Efectivo en mano"

#### Scenario: Detalle diario con neto
- **WHEN** un día del periodo tiene cortes por 420 Bs y el porcentaje del barbero es 70 %
- **THEN** la fila de ese día muestra "+420 Bs" y "Neto 294 Bs"

#### Scenario: Solo sus citas
- **WHEN** el barbero consulta su caja
- **THEN** solo se leen citas con su `barberId`

### Requirement: Formato de las pestañas de la agenda

All agenda tabs (Todos, Pendientes, Finalizado, Cancelados) SHALL show each appointment with its start hour on the left, and "Todos" MUST include cancelled and no-show appointments at their hour.

#### Scenario: Canceladas en "Todos"
- **WHEN** el día tiene una cita cancelada a las 18:00
- **THEN** "Todos" muestra su tarjeta en la fila de las 18:00, además del estado del bloque

#### Scenario: Mismo formato
- **WHEN** el barbero abre Pendientes, Finalizado o Cancelados
- **THEN** cada cita aparece con su hora a la izquierda, igual que en "Todos"

### Requirement: Cancelación por el barbero

The barber SHALL be able to cancel a pending (confirmed) appointment of their own with a reason from a list; any paid deposit MUST be returned by the barber in person (the app records it, it does not refund), and the block MUST become available again.

#### Scenario: Cancelar con adelanto
- **WHEN** el barbero cancela una cita con adelanto pagado y confirma que lo devolverá en físico
- **THEN** la cita queda cancelada por la barbería, el adelanto queda como devuelto en físico y el horario se libera
- **AND** el cliente la ve en "Canceladas" como "Cancelada por la barbería" con "Adelanto devuelto por la barbería"

#### Scenario: Sin confirmar la devolución
- **WHEN** la cita tiene adelanto y el barbero no confirma la devolución
- **THEN** la cancelación no se realiza

#### Scenario: Cita de otro barbero o ya cerrada
- **WHEN** el barbero intenta cancelar una cita que no es suya o que no está pendiente
- **THEN** el servidor lo rechaza

### Requirement: Día extra en un día de descanso

A barber's rest days SHALL stay closed by default, and the barber MUST be able to enable a specific rest date within the booking window with its own hours, affecting only that date; every screen and server validation MUST use those hours for that date.

#### Scenario: Reemplazo en un día de descanso
- **WHEN** Marco descansa los martes y habilita el martes 1 de 10:00 a 18:00
- **THEN** el paso 3, su agenda y su perfil muestran ese martes bloques de 10:00 a 17:00
- **AND** el martes siguiente sigue siendo de descanso

#### Scenario: Desactivar con citas
- **WHEN** el barbero desactiva un día extra que tiene citas confirmadas
- **THEN** se le avisa que las citas no se cancelan y debe atenderlas

#### Scenario: Día que ya trabaja
- **WHEN** se intenta habilitar como día extra una fecha que ya trabaja según su horario
- **THEN** el servidor lo rechaza

### Requirement: Horario por día de la semana

Each barber SHALL have working hours per weekday, Sunday included, where a day without hours is a day off; bookable 1-hour blocks for a date MUST come from that weekday's hours, and every screen and server validation MUST use them.

#### Scenario: Horario distinto según el día
- **WHEN** Luis atiende el lunes de 10:00 a 14:00 y el martes de 10:00 a 20:00
- **THEN** el paso 3, su agenda y su perfil muestran el lunes bloques de 10:00 a 13:00 y el martes de 10:00 a 19:00

#### Scenario: Domingo según el barbero
- **WHEN** es domingo, Marco atiende de 14:00 a 19:00 y Luis descansa
- **THEN** se puede reservar con Marco de 14:00 a 18:00
- **AND** Luis aparece sin horarios ese día

#### Scenario: Tarjeta con el horario de hoy
- **WHEN** el cliente ve las tarjetas de barbero en Inicio o en el paso 2
- **THEN** cada una muestra "Hoy" con el horario del día, o "Hoy descansa"

#### Scenario: Fuera del horario del día
- **WHEN** se intenta reservar, registrar un walk-in o bloquear una hora fuera del horario de ese día
- **THEN** el servidor lo rechaza

### Requirement: Bloqueo y desbloqueo de horarios en cualquier día reservable
The barber SHALL be able to block and unblock individual time slots for today or any future day within the booking window (`BOOKING_DAYS`, Bolivia time UTC−4) from their agenda or profile. The server SHALL validate the date window, barber schedule and existing bookings or active payment holds, and MUST update `slots` so clients see the change in real time.

#### Scenario: Bloquear y desbloquear un horario de hoy o un día futuro dentro de la ventana
- **WHEN** el barbero elige hoy o un día futuro dentro de la ventana de reserva (días 1 a `BOOKING_DAYS`) y bloquea un bloque libre de su horario
- **THEN** el servidor MUST crear el documento `slots/{barberId}_{date}_{HH00}` con `status: 'blocked'`
- **AND** ese horario MUST dejar de aparecer como disponible para los clientes en tiempo real
- **AND** al desbloquearlo, el servidor MUST eliminar ese bloqueo y el horario MUST volver a estar disponible

#### Scenario: Fecha pasada o fuera de la ventana de reserva
- **WHEN** se solicita bloquear un horario de una fecha anterior a hoy o posterior a `today + BOOKING_DAYS - 1` (en hora de Bolivia UTC−4)
- **THEN** el servidor MUST rechazar la operación con un mensaje claro sin escribir en `slots`

#### Scenario: Horario con cita activa o retenida para pago
- **WHEN** el barbero intenta bloquear un bloque que ya tiene una cita activa (`booked` / `walk_in`) o una retención de pago vigente (`held`)
- **THEN** el servidor MUST rechazar la operación sin modificar la cita ni la retención
- **AND** la interfaz MUST mostrar al barbero el motivo por el cual no se puede bloquear ese horario

### Requirement: Visualización y cobro de citas con cupón de descuento
The barber's agenda and `ChargeSheet` SHALL display the applied coupon discount (`basePrice`, `discountBs`, `finalPrice`, `depositAmount`) and compute the remaining balance to collect in the salon from `finalPrice - depositAmount`.

#### Scenario: Cobrar cita con cupón de descuento en ChargeSheet
- **WHEN** el barbero abre `ChargeSheet` para una cita con cupón de descuento
- **THEN** MUST ver el detalle del cupón aplicado y cobrar el saldo exacto (`finalPrice - depositAmount`)
