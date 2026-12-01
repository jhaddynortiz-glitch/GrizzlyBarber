## ADDED Requirements

### Requirement: Cupón de upgrade

A client SHALL be able to apply an upgrade coupon code while booking an eligible service; the server MUST validate it (exists, active, within dates, eligible service, one use per client), the client MUST pay the base service price, and the appointment MUST record the free upgrade so both client and barber see it.

#### Scenario: Cupón válido
- **WHEN** el cliente aplica `UPGRADEMASAJE` al reservar Platinum Experience
- **THEN** paga el precio de Platinum Experience y su cita muestra "+ Lavado con masaje (cupón)" en Mis Citas y en la agenda del barbero

#### Scenario: Cupón ya usado
- **WHEN** el cliente aplica un cupón que ya usó en otra cita activa o completada
- **THEN** se rechaza con "Ya usaste este cupón."

### Requirement: Cupón para dos personas

A client SHALL be able to apply a pair coupon to book two consecutive hours with the same barber for themselves and a companion at the coupon's total price, as a single appointment that holds both blocks with one deposit and one payment.

#### Scenario: Reserva para dos personas
- **WHEN** el cliente aplica `GRIZZLY2X70` y elige las 10:00 con Marco, con las 11:00 también libre
- **THEN** se crea una cita de 10:00 a 12:00 para 2 personas por 70 Bs que ocupa ambos bloques

#### Scenario: Hora siguiente ocupada
- **WHEN** con el cupón para dos personas la hora siguiente a la elegida no está libre
- **THEN** esa hora no se puede elegir y el servidor rechaza la reserva si se intenta
