# Delta Specification: `pagos` (`cupones-descuento-flujo-guiado`)

## ADDED Requirements

### Requirement: Cálculo de precio, adelanto y reparto con cupón de descuento
When a `discount` coupon is applied, the server SHALL compute `finalPrice = max(0, basePrice - discountBs)` and `depositAmount = min(configDeposit, finalPrice)` (setting `depositStatus: 'waived'` and skipping QR payment when `finalPrice === 0`). The barber's share in cash/summary calculations MUST be computed on the base price before the coupon discount, with 100% of `discountBs` absorbed by the salon.

#### Scenario: Descuento absorbe el adelanto o deja saldo en 0
- **WHEN** un cupón de descuento iguala o supera el precio del servicio (`finalPrice === 0`)
- **THEN** la cita MUST confirmarse sin cobro de adelanto (`depositStatus: 'waived'`)
- **AND** el cupón NO SHALL acumularse con un servicio gratis de Tarjeta Grizzly

#### Scenario: Reparto barbero/salón con cupón de descuento
- **WHEN** se completa una cita con `discountBs`
- **THEN** la comisión del barbero MUST calcularse sobre el precio base (`basePrice * barberSharePercent / 100`) y el descuento `discountBs` MUST descontarse íntegramente de la parte del salón
