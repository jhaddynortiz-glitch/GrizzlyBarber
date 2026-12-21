# Delta Specification: `agenda-barbero` (`cupones-descuento-flujo-guiado`)

## ADDED Requirements

### Requirement: Visualización y cobro de citas con cupón de descuento
The barber's agenda and `ChargeSheet` SHALL display the applied coupon discount (`basePrice`, `discountBs`, `finalPrice`, `depositAmount`) and compute the remaining balance to collect in the salon from `finalPrice - depositAmount`.

#### Scenario: Cobrar cita con cupón de descuento en ChargeSheet
- **WHEN** el barbero abre `ChargeSheet` para una cita con cupón de descuento
- **THEN** MUST ver el detalle del cupón aplicado y cobrar el saldo exacto (`finalPrice - depositAmount`)
