## ADDED Requirements

### Requirement: Gestión unificada de disponibilidad y horarios del barbero desde Admin
The Admin barber services tab (`AdminBarberServicesTab`) SHALL use the same unified day availability panel, hour-blocking separation, active appointment/hold conflict warnings, and dynamic `business_config/shop.bookingDays` window as the barber profile, persisting changes through authorized Cloud Functions with `adminLog` audit records.

#### Scenario: Consistencia de disponibilidad diaria y horario especial en Admin
- **WHEN** un administrador gestiona la disponibilidad de un barbero en `/admin/barberos/:barberId`
- **THEN** la pestaña de servicios MUST mostrar el mismo panel unificado (`Trabajar este día`, resumen del horario, acordeón `Cambiar horario`, barra contextual de hora y botón `Bloqueos recurrentes`) y la misma ventana `shop.bookingDays` que `/barbero/perfil`
- **AND** toda mutación de `blockedDates` o `extraDays` ejecutada por el admin MUST quedar registrada en `adminLog`
