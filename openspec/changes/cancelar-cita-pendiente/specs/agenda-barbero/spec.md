## ADDED Requirements

### Requirement: Cancelación por el barbero

The barber SHALL be able to cancel a pending (confirmed) appointment of their own with a reason from a list; any paid deposit MUST be returned by the barber in person (the app records it, it does not refund), and the block MUST become available again.

#### Scenario: Cancelar con adelanto
- **WHEN** el barbero cancela una cita con adelanto pagado y confirma que lo devolverá en físico
- **THEN** la cita queda cancelada por la barbería, el adelanto queda como devuelto en físico y el horario se libera
- **AND** el cliente la ve en "Canceladas" como "Cancelada por la barbería" con "Adelanto devuelto por la barbería"

#### Scenario: Sin confirmar la devolución
- **WHEN** la cita tiene adelanto y el barbero no confirma la devolución
- **THEN** la cancelación no se realiza

#### Scenario: Cita de otro barbero o ya cerrada
- **WHEN** el barbero intenta cancelar una cita que no es suya o que no está pendiente
- **THEN** el servidor lo rechaza
