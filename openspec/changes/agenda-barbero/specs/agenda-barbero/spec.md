## MODIFIED Requirements

### Requirement: Agenda del día
The barber SHALL see their schedule for the selected day (today and the next 4 days) as 1-hour blocks within their shift, each showing the appointment or "free", with tabs All, Pending, Finished and Cancelled including counters.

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
- **WHEN** el barbero cambia de día
- **THEN** el sistema MUST mostrar hoy y los 4 días siguientes con la cantidad de citas y de bloques libres de cada uno

#### Scenario: Bloque retenido por un pago en curso
- **WHEN** un cliente está pagando el adelanto de un bloque
- **THEN** la agenda MUST mostrar ese bloque como "Reservando…" sin datos de pago

#### Scenario: Primera visita
- **WHEN** el cliente de la cita no tiene citas completadas anteriores
- **THEN** la tarjeta MUST mostrar "1ª vez"
