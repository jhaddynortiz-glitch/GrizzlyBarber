## MODIFIED Requirements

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
- **WHEN** la solicitud de reserva trae un bloque fuera de la ventana de 5 días, fuera del turno del barbero o que ya empezó según la hora de Bolivia
- **THEN** el servidor MUST rechazarla sin crear la cita

#### Scenario: Nueva retención del mismo cliente
- **WHEN** un cliente con una cita `awaiting_payment` crea otra reserva
- **THEN** el servidor MUST expirar la anterior y liberar su bloque

## ADDED Requirements

### Requirement: Paso 4 — Pago del adelanto
Step 4 SHALL show the booking summary, the total and the 20% deposit, the payment QR with a download option, a 10-minute countdown and the "Ya realicé la transferencia" action, and SHALL react live to the appointment status.

#### Scenario: Pantalla de pago
- **WHEN** el servidor creó la cita y la orden
- **THEN** el paso 4 MUST mostrar servicio, barbero, fecha y hora, costo total, reserva del 20%, el QR y el tiempo restante

#### Scenario: Ya realicé la transferencia
- **WHEN** el cliente pulsa "Ya realicé la transferencia"
- **THEN** el sistema MUST mostrar "Detectando transferencia" con el monto real del adelanto y esperar la confirmación del servidor

#### Scenario: Cita confirmada
- **WHEN** la cita pasa a `confirmed`
- **THEN** el sistema MUST llevar al cliente al pase de turno y limpiar la reserva en curso

#### Scenario: Tiempo agotado
- **WHEN** el temporizador llega a cero o la cita pasa a `expired`
- **THEN** el sistema MUST avisar que el tiempo terminó y ofrecer elegir otro horario

#### Scenario: Horario tomado al crear la cita
- **WHEN** el servidor responde que el bloque ya está ocupado
- **THEN** el sistema MUST volver al paso 3 con un aviso

#### Scenario: Recargar en el paso 4
- **WHEN** el cliente recarga la página con una cita `awaiting_payment` vigente
- **THEN** el sistema MUST retomar esa cita con su tiempo restante sin crear otra

#### Scenario: Volver al paso 3 con un bloque retenido
- **WHEN** el cliente vuelve al paso 3 mientras su propia cita retiene un bloque
- **THEN** ese bloque MUST mostrarse libre para él
