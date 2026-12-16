## MODIFIED Requirements

### Requirement: Ventana de reserva y bloques
Bookable days SHALL be today and the next 9 days (10 days in total by default); each day SHALL be divided into 1-hour blocks within the barber's shift, and each appointment MUST occupy exactly one block. Block start times SHALL be 09:00–13:00 for the morning shift and 14:00–20:00 for the afternoon shift.

#### Scenario: Días disponibles
- **WHEN** el cliente llega al paso 3
- **THEN** el sistema MUST mostrar hoy y los 9 días siguientes (10 días en total), con la cantidad de bloques libres de cada día
- **AND** MUST mostrar sin cupos los días no laborables o bloqueados del barbero

#### Scenario: Bloques de hoy
- **WHEN** el cliente elige el día de hoy
- **THEN** el sistema MUST mostrar solo los bloques cuya hora de inicio aún no pasó

#### Scenario: Bloque ocupado
- **WHEN** un bloque tiene una cita `awaiting_payment`, `confirmed` o un walk-in
- **THEN** el bloque MUST mostrarse como no disponible

#### Scenario: Bloques por turno
- **WHEN** el barbero trabaja en el turno de tarde
- **THEN** los bloques del día MUST empezar a las 14:00, 15:00, 16:00, 17:00, 18:00, 19:00 y 20:00

### Requirement: Retención del horario y no solapamiento
When entering step 4 the system SHALL create the appointment in `awaiting_payment`, holding the block for 10 minutes; two appointments MUST NOT occupy the same block of the same barber. The payment deadline of the appointment and the hold of the block MUST be the same instant, calculated server-side. The appointment and the hold SHALL be created only by the server; clients MUST NOT create or modify appointments directly.

#### Scenario: Dos clientes eligen el mismo bloque
- **WHEN** dos clientes intentan reservar el mismo bloque del mismo barbero al mismo tiempo
- **THEN** solo uno MUST obtener la reserva
- **AND** el otro MUST recibir un aviso y volver a elegir horario

#### Scenario: Plazo de 10 minutos
- **WHEN** el cliente entra al paso 4 y se crea la cita
- **THEN** el plazo de pago y la retención del bloque MUST vencer 10 minutos después de la creación
- **AND** la cuenta regresiva del paso 4 MUST partir de 10:00

#### Scenario: Vence el tiempo de pago
- **WHEN** pasan 10 minutos sin que el cliente informe el pago
- **THEN** la cita MUST pasar a `expired` y el bloque MUST liberarse

#### Scenario: Pago informado antes de vencer
- **WHEN** el cliente informa el pago y la cita pasa a `payment_review` antes de que venzan los 10 minutos
- **THEN** la cita MUST NOT vencer por tiempo y el bloque MUST seguir ocupado

#### Scenario: Cliente escribe una cita directamente
- **WHEN** la app intenta crear o modificar un documento de `appointments`
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Validación en el servidor
- **WHEN** la solicitud de reserva trae un bloque fuera de la ventana de 10 días (antes de hoy o a partir del día 11), fuera del turno del barbero o que ya empezó según la hora de Bolivia
- **THEN** el servidor MUST rechazarla sin crear la cita

#### Scenario: Nueva retención del mismo cliente
- **WHEN** un cliente con una cita `awaiting_payment` crea otra reserva
- **THEN** el servidor MUST expirar la anterior y liberar su bloque
