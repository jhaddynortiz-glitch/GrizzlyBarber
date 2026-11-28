# Spec Delta

## MODIFIED Requirements

### Requirement: Redirección y rutas por rol
The system SHALL route each user to the area of their role and MUST block access to routes of other roles.

#### Scenario: Redirección después del login
- **WHEN** inicia sesión un usuario con `role: 'barber'`
- **THEN** el sistema MUST redirigir a `/barbero/agenda`
- **WHEN** inicia sesión un usuario con `role: 'client'`
- **THEN** el sistema MUST redirigir a `/`

#### Scenario: Ruta protegida sin sesión
- **WHEN** un visitante sin sesión abre una ruta que la requiere
- **THEN** el sistema MUST redirigir a `/login` y volver a la ruta original después de iniciar sesión

#### Scenario: Inicio visible sin sesión
- **WHEN** un visitante sin sesión abre `/`
- **THEN** el sistema MUST mostrar el Inicio con la opción "Iniciar sesión" en el header
- **AND** al elegir Reservar, Mis Citas o Perfil MUST redirigir a `/login` y volver a esa sección después de iniciar sesión

#### Scenario: Rol equivocado
- **WHEN** un usuario abre una ruta de otro rol (por ejemplo, un cliente abre `/barbero/agenda`)
- **THEN** el sistema MUST redirigirlo al inicio de su propio rol

#### Scenario: Sesión en resolución
- **WHEN** la app todavía está comprobando si hay una sesión activa
- **THEN** MUST mostrar una pantalla de carga y NO SHALL redirigir hasta conocer el resultado
