## MODIFIED Requirements

### Requirement: Retención del horario y no solapamiento
When entering step 4 the system SHALL create the appointment in `awaiting_payment`, holding the block for 10 minutes; two appointments MUST NOT occupy the same block of the same barber. The payment deadline of the appointment and the hold of the block MUST be the same instant, calculated server-side.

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
