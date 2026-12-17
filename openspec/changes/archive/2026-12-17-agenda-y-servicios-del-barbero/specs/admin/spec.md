## ADDED Requirements

### Requirement: Agenda y cobro del barbero desde el panel admin
The admin panel under `/admin/barberos/:id` ("Agenda" tab) SHALL display the barber's bookable days with available slots, filterable appointments (`Todos`, `Pendientes`, `Finalizados`), client details ("Ver ficha") and payment completion ("Finalizar y cobrar", awarding loyalty stamps), reusing the barber Cloud Functions authorized for `admin: true` and recording every admin action in `adminLog`.

#### Scenario: Ver citas del día y filtrar en Agenda del detalle
- **WHEN** el admin abre la pestaña "Agenda" de `/admin/barberos/:id`
- **THEN** MUST ver el carrusel de los días reservables con sus cupos, los filtros `Todos`, `Pendientes` y `Finalizados` con conteos y las citas del día elegido con cliente, servicio, estado, total, abono de reserva, saldo y nota del cliente

#### Scenario: Ver ficha y finalizar/cobrar una cita como admin
- **WHEN** el admin pulsa "Ver ficha" o "Finalizar y cobrar" sobre una cita pendiente del barbero
- **THEN** el sistema MUST reutilizar `getClientProfile`, `completeAppointment` o `markNoShow` autorizados para `admin: true`, sumar el sello de fidelización al completar y registrar la acción en `adminLog`

### Requirement: Disponibilidad y servicios del barbero desde el panel admin
The admin panel under `/admin/barberos/:id` ("Servicios" tab) SHALL let an admin toggle full-day inactivity, block or unblock individual hours and recurring block rules without overwriting existing bookings, and enable, edit or add the barber's service offerings via Cloud Functions audited in `adminLog`.

#### Scenario: Bloquear día o horas sin pisar citas activas
- **WHEN** el admin activa "Inactivo todo el día", bloquea o desbloquea una hora libre, o guarda un bloqueo recurrente en "Servicios" del detalle
- **THEN** la Cloud Function correspondiente (`setBarberDayInactive`, `toggleHourBlock`, `setBlockRule` o `setExtraDay`) MUST autorizar al admin sobre ese `barberId`, impedir bloquear horas con citas o retenciones activas y registrar la acción en `adminLog`

#### Scenario: Activar, editar o agregar servicios del barbero como admin
- **WHEN** el admin activa/pausa un servicio, edita su precio o duración, o crea un servicio nuevo en "Mis servicios" de `/admin/barberos/:id`
- **THEN** `setOffering` o `createService` MUST aplicarlo sobre `barbers/{id}` y registrar la acción en `adminLog`

#### Scenario: Rechazo sin acceso admin ni rol de barbero dueño
- **WHEN** un cliente o un barbero distinto sin `admin: true` intenta operar la agenda, bloqueos o servicios de otro `barberId`
- **THEN** la Cloud Function MUST rechazar la llamada (`permission-denied`) sin modificar la base de datos
