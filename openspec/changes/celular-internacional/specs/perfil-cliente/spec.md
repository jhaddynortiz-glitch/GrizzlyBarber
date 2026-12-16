## ADDED Requirements

### Requirement: Celular con código de país
Every phone field (registration, profile completion, profile edit and walk-in) SHALL offer a searchable country code selector with Bolivia (+591) selected by default, SHALL validate the number for the chosen country and SHALL store it in E.164 format (`+<country code><number>`). The server MUST apply the same rule.

#### Scenario: Celular de Bolivia
- **WHEN** el usuario deja Bolivia (+591) y escribe 8 dígitos que empiezan con 5, 6 o 7
- **THEN** el sistema MUST aceptarlo y guardarlo como `+591` seguido de los 8 dígitos

#### Scenario: Celular de Bolivia inválido
- **WHEN** el usuario deja Bolivia y escribe un número que no tiene 8 dígitos o no empieza con 5, 6 o 7
- **THEN** el sistema MUST mostrar "Celular de 8 dígitos que empiece con 5, 6 o 7." y NO SHALL guardarlo

#### Scenario: Celular de otro país
- **WHEN** el usuario elige otro país en el selector y escribe un número válido para ese país
- **THEN** el sistema MUST aceptarlo y guardarlo en formato E.164

#### Scenario: Número extranjero inválido
- **WHEN** el número no es válido para el país elegido
- **THEN** el sistema MUST mostrar "Número no válido para <país>." y NO SHALL guardarlo

#### Scenario: Buscar el país
- **WHEN** el usuario abre el selector y escribe parte del nombre del país o de su código
- **THEN** la lista MUST mostrar solo los países que coinciden, con su nombre en español y su código

#### Scenario: Número ya guardado
- **WHEN** el cliente edita un celular ya guardado (por ejemplo `+59171234567`)
- **THEN** el selector MUST mostrar su país y el campo su número nacional, y guardarlo sin cambios si no lo edita

#### Scenario: Escritura directa en Firestore
- **WHEN** un cliente intenta guardar en `users/{uid}` un `phone` que no está en E.164, o un `+591` que no tiene 8 dígitos empezando con 5, 6 o 7
- **THEN** las reglas de Firestore MUST rechazar la escritura

## MODIFIED Requirements

### Requirement: Datos del perfil
The client profile SHALL show an initials avatar, name, member code `#GZ-XXXX` and member-since year, and let the client edit name and phone. The member code SHALL be assigned once by the server and be unique.

#### Scenario: Ver perfil
- **WHEN** el cliente abre `/perfil`
- **THEN** el sistema MUST mostrar sus datos y su código de miembro
- **AND** MUST mostrar el celular con formato internacional (por ejemplo `+591 71234567`)

#### Scenario: Editar datos
- **WHEN** el cliente cambia su nombre o celular
- **THEN** el sistema MUST validar el celular con la regla de "Celular con código de país" y guardar el cambio
- **AND** NO SHALL permitir modificar `role`, `memberCode` ni `loyalty`

#### Scenario: Primer ingreso sin código
- **WHEN** el cliente abre su perfil y aún no tiene código de miembro
- **THEN** el servidor MUST asignarle un código único `#GZ-XXXX` que no cambia después
