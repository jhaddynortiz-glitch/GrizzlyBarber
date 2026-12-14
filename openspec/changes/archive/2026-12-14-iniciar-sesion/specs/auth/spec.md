# Spec Delta

## ADDED Requirements

### Requirement: Recordarme
The login screen SHALL let the user choose whether the session persists after closing the browser.

#### Scenario: Recordarme marcado
- **WHEN** el usuario inicia sesión con "Recordarme en este equipo" marcado
- **THEN** la sesión MUST seguir activa al cerrar y volver a abrir el navegador

#### Scenario: Recordarme desmarcado
- **WHEN** el usuario inicia sesión con "Recordarme en este equipo" desmarcado
- **THEN** la sesión MUST terminar al cerrar la pestaña o el navegador

### Requirement: Retorno tras iniciar sesión
After signing in, the system SHALL return the user to the protected route that sent them to the login, when that route belongs to their role, and MUST ignore redirect targets outside the application.

#### Scenario: Volver a la sección pedida
- **WHEN** un cliente llega a `/login?redirect=%2Fcitas` e inicia sesión
- **THEN** el sistema MUST llevarlo a `/citas`

#### Scenario: Ruta de otro rol
- **WHEN** un cliente llega a `/login?redirect=%2Fbarbero%2Fagenda` e inicia sesión
- **THEN** el sistema MUST llevarlo al inicio de su rol (`/`)

#### Scenario: Destino externo
- **WHEN** el parámetro `redirect` apunta fuera de la aplicación (por ejemplo `//sitio-externo.com`)
- **THEN** el sistema MUST ignorarlo y llevar al usuario al inicio de su rol

### Requirement: Mensajes de error del inicio de sesión
The login screen SHALL show errors in Spanish and MUST NOT reveal whether the email exists.

#### Scenario: Campos vacíos o correo inválido
- **WHEN** el usuario envía el formulario con el correo vacío o mal escrito, o sin contraseña
- **THEN** el sistema MUST mostrar el error junto al campo y NO SHALL contactar a Firebase

#### Scenario: Demasiados intentos o sin conexión
- **WHEN** Firebase rechaza el ingreso por demasiados intentos o por falta de conexión
- **THEN** el sistema MUST mostrar un mensaje que explique la causa y cómo continuar

#### Scenario: Ventana de Google cerrada
- **WHEN** el usuario cierra la ventana de Google sin completar el ingreso
- **THEN** el sistema NO SHALL mostrar un error
