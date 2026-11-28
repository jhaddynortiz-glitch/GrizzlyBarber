## MODIFIED Requirements

### Requirement: Devoluciones
When a deposit must be refunded (cancellation more than 2 hours before, or a late payment), the system SHALL mark it `refund_pending` until the refund is executed. For cancellations, the appointment `depositStatus` SHALL also be `refund_pending`.

#### Scenario: Devolución pendiente
- **WHEN** una cita se cancela con más de 2 horas de anticipación
- **THEN** el pago MUST pasar a `refund_pending`
- **AND** el mecanismo de devolución (API o manual) MUST definirse al integrar Libélula

#### Scenario: Adelanto perdido
- **WHEN** una cita se cancela con 2 horas o menos de anticipación
- **THEN** el pago MUST pasar a `forfeited` y NO SHALL devolverse
