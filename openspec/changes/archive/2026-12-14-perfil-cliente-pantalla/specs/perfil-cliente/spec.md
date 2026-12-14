## MODIFIED Requirements

### Requirement: Datos del perfil
The client profile SHALL show an initials avatar, name, member code `#GZ-XXXX` and member-since year, and let the client edit name and phone. The member code SHALL be assigned once by the server and be unique.

#### Scenario: Ver perfil
- **WHEN** el cliente abre `/perfil`
- **THEN** el sistema MUST mostrar sus datos y su código de miembro

#### Scenario: Editar datos
- **WHEN** el cliente cambia su nombre o celular
- **THEN** el sistema MUST validar el formato (+591, 8 dígitos) y guardar el cambio
- **AND** NO SHALL permitir modificar `role`, `memberCode` ni `loyalty`

#### Scenario: Primer ingreso sin código
- **WHEN** el cliente abre su perfil y aún no tiene código de miembro
- **THEN** el servidor MUST asignarle un código único `#GZ-XXXX` que no cambia después

### Requirement: Ficha técnica de corte
The client SHALL maintain a haircut profile (usual style, sides, beard and lines, finish) visible to the barber who serves them. Each field SHALL be optional short text (up to 60 characters). The barber SHALL obtain it through the server only for their own appointments.

#### Scenario: Actualizar fórmula
- **WHEN** el cliente pulsa "Actualizar mi fórmula de corte" y guarda
- **THEN** el sistema MUST guardar la ficha en su perfil

#### Scenario: Barbero ve la ficha
- **WHEN** un barbero abre una cita de ese cliente
- **THEN** el sistema MUST mostrarle la ficha técnica de corte del cliente

#### Scenario: Barbero ajeno
- **WHEN** un barbero pide la ficha de un cliente de una cita que no es suya
- **THEN** el servidor MUST rechazarlo

## ADDED Requirements

### Requirement: Perfil obligatorio para clientes
A signed-in client without a profile document SHALL complete name, phone and terms before using Booking, My Appointments or Profile; the server SHALL reject bookings from clients without a profile.

#### Scenario: Cliente entra con Google desde el login
- **WHEN** un cliente sin perfil abre Reservar, Mis Citas o Perfil
- **THEN** el sistema MUST llevarlo a "Completa tu perfil" y, al guardar, devolverlo a la pantalla que pidió

#### Scenario: Reserva sin perfil
- **WHEN** un cliente sin perfil intenta crear una reserva directamente en el servidor
- **THEN** el servidor MUST rechazarla con "Completa tu perfil (nombre y celular) para reservar."

### Requirement: Datos del cliente al día en sus citas
When a client creates or edits their name or phone, the server SHALL update the client name and phone stored in all of their appointments, so the barber always sees current data.

#### Scenario: Nombre agregado después de reservar
- **WHEN** un cliente completa o cambia su nombre o celular después de haber reservado
- **THEN** sus citas MUST mostrar el nombre y celular nuevos en la agenda del barbero
