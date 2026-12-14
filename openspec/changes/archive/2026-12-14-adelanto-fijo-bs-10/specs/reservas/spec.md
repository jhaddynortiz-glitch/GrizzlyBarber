## RENAMED Requirements

- FROM: `### Requirement: Adelanto del 20%`
- TO: `### Requirement: Adelanto fijo`

## MODIFIED Requirements

### Requirement: Adelanto fijo
The deposit SHALL be a fixed amount configured by the shop (Bs 10 by default), calculated server-side and never greater than the appointment price; confirmation MUST come only from the payment provider notification.

#### Scenario: Monto del adelanto
- **WHEN** el servidor crea la cita
- **THEN** el adelanto MUST ser el monto fijo configurado por la barbería, o Bs 10 si no hay uno válido
- **AND** MUST NOT depender del precio del servicio, salvo que el precio sea menor: en ese caso el adelanto MUST ser igual al precio

#### Scenario: Pago confirmado
- **WHEN** el proveedor de pago notifica el pago del adelanto dentro del plazo
- **THEN** la cita MUST pasar a `confirmed`, con `depositStatus: 'paid'` y un código `#GB-XXXXX`
- **AND** el cliente MUST ver el pase de turno

#### Scenario: El cliente pulsa "Ya realicé la transferencia"
- **WHEN** el cliente pulsa el botón sin que haya notificación del proveedor
- **THEN** el sistema MUST mostrar "Verificando pago" y NO SHALL confirmar la cita

#### Scenario: Proveedor simulado en desarrollo
- **WHEN** la app corre con el proveedor simulado
- **THEN** MUST existir una forma de simular "pago recibido" y "pago vencido" que no esté disponible en producción

### Requirement: Paso 4 — Pago del adelanto
Step 4 SHALL show the booking summary, the total and the fixed deposit, the payment QR with a download option, a 10-minute countdown and the "Ya realicé la transferencia" action, and SHALL react live to the appointment status.

#### Scenario: Pantalla de pago
- **WHEN** el servidor creó la cita y la orden
- **THEN** el paso 4 MUST mostrar servicio, barbero, fecha y hora, costo total, el adelanto fijo guardado en la cita, el QR y el tiempo restante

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
