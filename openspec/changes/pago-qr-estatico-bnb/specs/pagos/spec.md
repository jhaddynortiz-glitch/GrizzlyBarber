## ADDED Requirements

### Requirement: Pago con QR estático y verificación del barbero

Bookings SHALL require a fixed deposit (Bs 10 by default) paid through the shop's static BNB QR; the client MUST report the payment within the hold time and the barber MUST verify it before the appointment is confirmed.

#### Scenario: Cliente informa el pago
- **WHEN** el cliente paga con el QR y toca "Ya pagué" dentro de los 15 minutos
- **THEN** la cita queda "Por verificar" y el horario queda ocupado

#### Scenario: Barbero confirma
- **WHEN** el barbero confirma el pago de una cita "Por verificar"
- **THEN** la cita queda confirmada con su código y el adelanto como pagado

#### Scenario: Barbero rechaza
- **WHEN** el barbero rechaza el pago
- **THEN** la cita se cancela como "Pago no verificado" y el horario se libera

#### Scenario: Sin informar el pago
- **WHEN** pasan 15 minutos sin que el cliente toque "Ya pagué"
- **THEN** la retención vence y el horario se libera
