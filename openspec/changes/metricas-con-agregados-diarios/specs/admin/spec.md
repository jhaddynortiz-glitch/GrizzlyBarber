## ADDED Requirements

### Requirement: Agregados diarios de citas del panel
Resumen · Caja (`getAdminSummary`), Resumen · Conversión (`getAdminConversion`) y la lista de Barberos (`listAdminBarbers`) SHALL leer los días anteriores a hoy (hora de Bolivia) desde el agregado `metrics_daily/{YYYY-MM-DD}.bookings`, que escribe solo el servidor, y MUST calcular en vivo, desde sus citas, solo hoy y los días futuros del rango. Las cifras MUST ser las mismas que da el cálculo sobre todas las citas del rango.

#### Scenario: Día cerrado con agregado
- **WHEN** el rango consultado incluye un día anterior a hoy que tiene `bookings` en `metrics_daily`
- **THEN** la función MUST usar ese agregado y MUST NOT leer las citas de ese día

#### Scenario: Día cerrado sin agregado
- **WHEN** a un día anterior a hoy le falta `bookings`
- **THEN** la función MUST leer las citas de ese día (agrupando días seguidos en una sola consulta) y usarlas igual que hoy

#### Scenario: Contenido del agregado
- **WHEN** el servidor escribe el agregado de un día
- **THEN** MUST guardar solo totales, sin datos personales: cortes cobrados, ingresos, cobrado por QR y en efectivo, walk-ins, cortes e ingresos por barbero (con su nombre), canceladas sin liberar, no-show, pagos QR confirmados, sin pagar y vencidos, cancelaciones por quién y por motivo, y citas válidas
- **AND** MUST escribirlo solo en el campo `bookings`, sin modificar los contadores del embudo del mismo documento

#### Scenario: Cierre y correcciones
- **WHEN** pasa la medianoche en hora de Bolivia
- **THEN** el servidor MUST escribir el agregado de ayer y rehacer el de los 7 días anteriores
- **WHEN** cambia una cita cuyo día (antes o después del cambio) es anterior a hoy
- **THEN** el servidor MUST recalcular el agregado de ese día
- **AND** un cambio en una cita de hoy o futura MUST NOT escribir agregados

#### Scenario: Mismas cifras
- **WHEN** se comparan Caja, Conversión y los cortes e ingresos del mes de Barberos con el cálculo sobre todas las citas, para el mismo período
- **THEN** MUST dar los mismos números

### Requirement: Lecturas acotadas al quitar el rol de barbero
La vista previa (`previewRemoveBarber`) y la quita (`removeBarberInDb`) SHALL leer los horarios (`slots`) solo de los días en que el barbero quitado tiene citas por reasignar, y MUST NOT leer todos los horarios futuros. El plan de reasignación MUST ser el mismo.

#### Scenario: Barbero con citas futuras
- **WHEN** el admin quita a un barbero con citas futuras en algunos días
- **THEN** el sistema MUST leer solo los horarios de esos días, de todos los barberos, y armar el mismo plan que antes

#### Scenario: Barbero sin citas futuras
- **WHEN** el barbero no tiene citas por reasignar
- **THEN** el sistema MUST NOT leer horarios
