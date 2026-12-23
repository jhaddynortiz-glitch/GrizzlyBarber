## ADDED Requirements

### Requirement: Grilla de ocupación dinámica en Resumen · Demanda
The Admin demand `OccupancyGrid` SHALL derive its hour rows dynamically from the effective working hours (including `extraDays`) of active barbers in the queried period instead of a fixed `09:00–20:00` range.

#### Scenario: Horas fuera de 09:00–20:00 en la grilla de ocupación
- **WHEN** un barbero atiende a las `08:00` o `21:00` (por su `schedule` o `extraDays`) dentro del periodo consultado
- **THEN** `getAdminDemand` y `OccupancyGrid` MUST incluir esas filas horarias y mostrar el rango real en el encabezado
