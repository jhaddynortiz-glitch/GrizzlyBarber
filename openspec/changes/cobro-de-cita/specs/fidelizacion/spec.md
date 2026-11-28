## MODIFIED Requirements

### Requirement: Acumulación de cortes
Each appointment that becomes `completed` SHALL add one stamp to the client's loyalty card, computed server-side. The server SHALL also increase the client's total completed cuts and the barber's cut count.

#### Scenario: Cita completada
- **WHEN** una cita pagada (reserva o walk-in de un cliente registrado) pasa a `completed`
- **THEN** el servidor MUST sumar 1 sello a `users/{uid}.loyalty.stamps`

#### Scenario: Citas que no suman
- **WHEN** una cita termina `cancelled`, `expired` o `no_show`, o se pagó con un servicio gratis
- **THEN** el servidor NO SHALL sumar sellos

#### Scenario: Suma única
- **WHEN** la misma cita se procesa más de una vez
- **THEN** el servidor MUST sumar el sello una sola vez

#### Scenario: Escritura desde el cliente
- **WHEN** un cliente intenta modificar sus sellos o sus beneficios
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Totales
- **WHEN** una cita pasa a `completed`
- **THEN** el servidor MUST sumar 1 a `users/{uid}.loyalty.totalCompletedCuts` y a `barbers/{id}.cutsCount`
