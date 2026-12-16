## MODIFIED Requirements

### Requirement: Recuperación de contraseña
The system SHALL let a user request a password reset email from its own **Recuperar contraseña** screen at `/recuperar`, without revealing whether an account exists for the email.

#### Scenario: Solicitud de restablecimiento
- **WHEN** el usuario ingresa su email en "¿Olvidaste tu clave?"
- **THEN** el sistema MUST enviar el correo de restablecimiento de Firebase Auth
- **AND** MUST mostrar el mismo mensaje exista o no la cuenta

#### Scenario: Pantalla propia desde el login
- **WHEN** el usuario toca "¿Olvidaste tu clave?" en `/login`
- **THEN** el sistema MUST llevarlo a `/recuperar`
- **AND** MUST precargar el correo que ya había escrito, sin ponerlo en la URL

#### Scenario: Correo inválido
- **WHEN** el usuario envía un correo vacío o con formato inválido
- **THEN** el sistema MUST mostrar "Ingresa un correo válido." junto al campo
- **AND** MUST NOT llamar a Firebase Auth

#### Scenario: Mensaje neutro y aviso para cuentas de Google
- **WHEN** el envío termina sin error, o Firebase responde que el usuario no existe
- **THEN** el sistema MUST mostrar "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña."
- **AND** MUST indicar que quien se registró con Google entra con "Continuar con Google"
- **AND** MUST NOT mostrar un mensaje distinto según exista la cuenta o su proveedor

#### Scenario: Errores del envío
- **WHEN** Firebase responde `auth/too-many-requests`
- **THEN** el sistema MUST mostrar "Demasiados intentos. Espera unos minutos e inténtalo de nuevo."
- **WHEN** Firebase responde `auth/network-request-failed`
- **THEN** el sistema MUST mostrar "No hay conexión. Revisa tu internet e inténtalo de nuevo."
- **WHEN** ocurre otro error
- **THEN** el sistema MUST mostrar "No pudimos enviar el enlace. Inténtalo de nuevo."

#### Scenario: Correo en español y regreso a la app
- **WHEN** el sistema pide el correo de restablecimiento
- **THEN** MUST pedirlo en español
- **AND** MUST indicar como `continueUrl` la ruta `/login` del mismo origen de la app
