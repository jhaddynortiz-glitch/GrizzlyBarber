# Delta Specification: `reservas` (`servicios-de-varios-bloques`)

## ADDED Requirements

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
