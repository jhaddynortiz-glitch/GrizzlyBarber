## ADDED Requirements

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
