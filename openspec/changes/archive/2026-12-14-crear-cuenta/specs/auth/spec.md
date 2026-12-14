# Spec Delta

## MODIFIED Requirements

### Requirement: Registro con email y contraseña
The system SHALL allow a visitor to create a client account with full name, Bolivian mobile phone (+591), email and password (minimum 8 characters), after accepting the terms of service.

#### Scenario: Registro exitoso
- **WHEN** el visitante completa nombre, celular, correo y una contraseña de 8 o más caracteres, y acepta los términos
- **THEN** el sistema MUST crear la cuenta en Firebase Auth y el perfil `users/{uid}` con nombre, correo, celular y fecha de aceptación de términos
- **AND** MUST llevarlo a la ruta pedida (`?redirect=`) o, si no hay, al Inicio

#### Scenario: Datos inválidos
- **WHEN** falta un campo obligatorio, el celular no tiene 8 dígitos empezando en 6 o 7, el correo es inválido, la contraseña tiene menos de 8 caracteres o no se aceptaron los términos
- **THEN** el sistema MUST mostrar el error junto al campo y NO SHALL crear la cuenta

#### Scenario: Correo ya registrado
- **WHEN** el correo ya pertenece a una cuenta
- **THEN** el sistema MUST indicarlo y ofrecer ir a "Iniciar sesión"

## ADDED Requirements

### Requirement: Registro con Google
The registration screen SHALL allow signing up with Google and MUST collect the missing mobile phone and terms acceptance on the same screen before continuing.

#### Scenario: Google sin celular
- **WHEN** el visitante se registra con Google y su perfil no tiene celular
- **THEN** la pantalla MUST pedir solo celular y aceptación de términos, con el nombre y correo de Google ya completados
- **AND** NO SHALL continuar hasta guardarlos

#### Scenario: Google con perfil completo
- **WHEN** el usuario que se registra con Google ya tiene celular en su perfil
- **THEN** el sistema MUST llevarlo directamente a la ruta pedida o al Inicio

### Requirement: Perfil del usuario en Firestore
Each user SHALL only create, read and update their own profile document, and MUST NOT be able to write their role.

#### Scenario: Escribir el perfil propio
- **WHEN** un usuario guarda su perfil con campos válidos
- **THEN** Firestore MUST aceptar la escritura

#### Scenario: Perfil ajeno o rol
- **WHEN** un usuario intenta leer o escribir el perfil de otro, o incluir el campo `role` en el suyo
- **THEN** Firestore MUST rechazar la operación
