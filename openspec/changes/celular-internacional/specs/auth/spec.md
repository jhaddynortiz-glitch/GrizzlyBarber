## MODIFIED Requirements

### Requirement: Registro con email y contraseña
The system SHALL allow a visitor to create a client account with full name, mobile phone with country code (Bolivia +591 by default), email and password (minimum 8 characters), after accepting the terms of service.

#### Scenario: Registro exitoso
- **WHEN** el visitante completa nombre, celular, correo y una contraseña de 8 o más caracteres, y acepta los términos
- **THEN** el sistema MUST crear la cuenta en Firebase Auth y el perfil `users/{uid}` con nombre, correo, celular en formato E.164 y fecha de aceptación de términos
- **AND** MUST llevarlo a la ruta pedida (`?redirect=`) o, si no hay, al Inicio

#### Scenario: Datos inválidos
- **WHEN** falta un campo obligatorio, el celular no cumple la regla de "Celular con código de país" (Bolivia: 8 dígitos empezando en 5, 6 o 7; otro país: número válido para ese país), el correo es inválido, la contraseña tiene menos de 8 caracteres o no se aceptaron los términos
- **THEN** el sistema MUST mostrar el error junto al campo y NO SHALL crear la cuenta

#### Scenario: Correo ya registrado
- **WHEN** el correo ya pertenece a una cuenta
- **THEN** el sistema MUST indicarlo y ofrecer ir a "Iniciar sesión"
