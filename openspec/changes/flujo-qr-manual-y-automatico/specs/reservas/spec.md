## MODIFIED Requirements

### Requirement: Paso 4 — Pago del adelanto
Step 4 SHALL show the booking summary, the total and the fixed deposit, the payment QR with a download option and the hold countdown, and SHALL react live to the appointment status. What follows the QR depends on how the appointment is charged: the static QR asks the client to report the payment, a per-booking QR waits for the provider.

#### Scenario: Pantalla de pago
- **WHEN** el servidor creó la cita y la orden
- **THEN** el paso 4 MUST mostrar servicio, barbero, fecha y hora, costo total, el adelanto fijo guardado en la cita, el QR y el tiempo restante

#### Scenario: Cobro con QR estático (modo Manual)
- **WHEN** la cita se cobra con el QR estático del BNB
- **THEN** el paso 4 MUST mostrar los datos de la cuenta, el comprobante opcional y "Ya pagué"

#### Scenario: Ya realicé la transferencia
- **WHEN** la cita se cobra con un QR propio de la cita
- **THEN** el paso 4 MUST mostrar "Detectando transferencia" con el monto real del adelanto desde el inicio, sin comprobante, sin "Ya pagué" y sin el botón "Ya realicé la transferencia", y esperar la confirmación del servidor
- **AND** solo si el proveedor de la cita es el simulado MUST mostrar las acciones de simulación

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
