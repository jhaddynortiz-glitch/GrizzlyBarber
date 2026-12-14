## ADDED Requirements

### Requirement: Caja y cuentas del barbero

The barber SHALL see their earnings from completed appointments for a chosen day, week or month: total earned, number of cuts, split by payment method (QR / transfer vs cash) and a daily breakdown with the barber's net share, computed with a shop-configurable percentage (default 70 %).

#### Scenario: Totales del periodo
- **WHEN** el barbero abre "Caja" y elige la semana actual
- **THEN** ve el total ganado y el total de cortes de sus citas completadas de esa semana
- **AND** las citas canceladas, no presentadas o pendientes no suman

#### Scenario: Métodos de cobro
- **WHEN** una cita completada tuvo adelanto por QR y saldo cobrado en caja
- **THEN** el adelanto suma en "QR / Transferencia" y el saldo en "Efectivo en mano"

#### Scenario: Detalle diario con neto
- **WHEN** un día del periodo tiene cortes por 420 Bs y el porcentaje del barbero es 70 %
- **THEN** la fila de ese día muestra "+420 Bs" y "Neto 294 Bs"

#### Scenario: Solo sus citas
- **WHEN** el barbero consulta su caja
- **THEN** solo se leen citas con su `barberId`
