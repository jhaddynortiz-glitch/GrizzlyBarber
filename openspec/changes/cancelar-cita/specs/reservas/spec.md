## MODIFIED Requirements

### Requirement: Cancelación por el cliente
A client SHALL be able to cancel a confirmed appointment that has not started, giving a mandatory reason from a fixed list; the deposit is marked for refund if cancelled more than 2 hours before the start, otherwise it is forfeited. In both cases the block SHALL be released. Cancellation SHALL be performed by the server.

#### Scenario: Cancelación con más de 2 horas
- **WHEN** el cliente cancela con más de 2 horas de anticipación
- **THEN** la cita MUST pasar a `cancelled` con `depositStatus: 'refund_pending'` y el bloque MUST liberarse

#### Scenario: Cancelación con 2 horas o menos
- **WHEN** el cliente cancela con 2 horas o menos de anticipación
- **THEN** la cita MUST pasar a `cancelled` con `depositStatus: 'forfeited'`
- **AND** antes de confirmar el sistema MUST advertir que perderá el adelanto
- **AND** el bloque MUST liberarse

#### Scenario: Motivo obligatorio
- **WHEN** el cliente intenta cancelar sin elegir un motivo de la lista ("Llegaré tarde", "Imprevisto personal", "Imprevisto laboral", "Quiero otro servicio")
- **THEN** el sistema MUST impedirlo

#### Scenario: Cita que ya empezó o no confirmada
- **WHEN** el cliente intenta cancelar una cita que ya empezó o que no está `confirmed`
- **THEN** el servidor MUST rechazarlo sin modificar la cita

#### Scenario: Cita ajena
- **WHEN** un usuario intenta cancelar una cita que no es suya
- **THEN** el servidor MUST rechazarlo

#### Scenario: Registro de la cancelación
- **WHEN** se cancela una cita
- **THEN** la cita MUST guardar el motivo, las horas de anticipación y la fecha de cancelación
