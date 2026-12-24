## MODIFIED Requirements

### Requirement: Datos del cliente al día en sus citas
When a client creates or edits their name or phone, the server SHALL update the client name and phone stored in their appointments dated today or later, so the barber always sees current data. Past appointments SHALL keep the name and phone they had when they were attended.

#### Scenario: Nombre agregado después de reservar
- **WHEN** un cliente completa o cambia su nombre o celular después de haber reservado
- **THEN** sus citas de hoy en adelante MUST mostrar el nombre y celular nuevos en la agenda del barbero

#### Scenario: Historial sin cambios
- **WHEN** un cliente cambia su nombre o celular
- **THEN** el servidor MUST NOT leer ni modificar sus citas de días anteriores a hoy
