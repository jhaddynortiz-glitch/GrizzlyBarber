## ADDED Requirements

### Requirement: Pase de turno
After the deposit is confirmed, the client SHALL see a booking pass with the booking code, barber and chair, date, time range and duration, the shop address with a map link, and the breakdown of service price, paid deposit and balance to pay at the shop.

#### Scenario: Cita confirmada
- **WHEN** el cliente llega al pase con una cita propia `confirmed`
- **THEN** el sistema MUST mostrar el código `#GB-XXXXX`, barbero, sillón, fecha, horario, duración y dirección con "Ver mapa"
- **AND** MUST mostrar el costo del servicio, el adelanto pagado y el saldo a pagar en el salón (costo − adelanto)

#### Scenario: Cita no confirmada o ajena
- **WHEN** la cita no existe, no es del cliente o aún no está confirmada
- **THEN** el sistema MUST NOT mostrar el pase y MUST ofrecer ir a "Mis Citas"

#### Scenario: Reserva en curso
- **WHEN** el cliente llega al pase
- **THEN** el sistema MUST limpiar la reserva en curso para que una nueva reserva empiece desde el paso 1

#### Scenario: Dirección configurable
- **WHEN** el responsable cambia la dirección en los datos de la barbería
- **THEN** el pase MUST mostrar la nueva dirección sin cambiar el código
