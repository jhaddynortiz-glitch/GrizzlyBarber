## ADDED Requirements

### Requirement: Horario inicial al asignar barbero y edición semanal en Admin
When an admin assigns a new barber (`assignBarber`), the system SHALL initialize `schedule` from `business_config/shop.schedule` instead of `null`, and `AdminBarberServicesTab` SHALL expose the same **"Mi horario semanal"** sheet with `adminLog` auditing.

#### Scenario: Alta de barbero con horario del negocio
- **WHEN** el admin crea o asigna un barbero nuevo con `assignBarber`
- **THEN** el documento `barbers/{barberId}` MUST crearse con el `schedule` vigente de `business_config/shop` (o el horario estándar Lun–Sáb si no existe) en lugar de `schedule: null`

#### Scenario: Edición del horario semanal del barbero desde Admin
- **WHEN** el admin abre **"Mi horario semanal"** en `/admin/barberos/:barberId` y guarda cambios
- **THEN** `setWeeklySchedule` MUST autorizar al admin, actualizar `schedule` y registrar la acción en `adminLog`
