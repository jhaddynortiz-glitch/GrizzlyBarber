# Delta Specification: `citas-cliente` (`cupones-descuento-flujo-guiado`)

## ADDED Requirements

### Requirement: Visualización de descuento de cupón en Mis Citas
Appointment cards in `/citas` SHALL display the applied coupon badge/summary and the real net total and remaining balance (`price - depositAmount`) when a discount coupon was applied.

#### Scenario: Ver cita con cupón de descuento en Mis Citas
- **WHEN** el cliente consulta una cita que tiene un cupón de descuento aplicado
- **THEN** la tarjeta MUST mostrar el código/etiqueta del cupón y el desglose con el precio final tras el descuento y el saldo restante
