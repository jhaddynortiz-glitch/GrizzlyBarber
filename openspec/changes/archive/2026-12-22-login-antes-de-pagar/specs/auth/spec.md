## MODIFIED Requirements

### Requirement: Redirección y rutas por rol
The system SHALL route each user to the area of their role and MUST block access to routes of other roles. Booking steps 1 to 3 (`/reservar`, `/reservar/servicio`, `/reservar/barbero`, `/reservar/horario`) SHALL be open to visitors and clients; the payment step and the client's sections SHALL require a client session.

#### Scenario: Redirección después del login
- **WHEN** inicia sesión un usuario con `role: 'barber'`
- **THEN** el sistema MUST redirigir a `/barbero/agenda`
- **WHEN** inicia sesión un usuario con el claim `admin: true` (cliente o barbero)
- **THEN** el sistema MUST redirigir a `/admin`
- **WHEN** inicia sesión un usuario con `role: 'client'`
- **THEN** el sistema MUST redirigir a `/`

#### Scenario: Ruta protegida sin sesión
- **WHEN** un visitante sin sesión abre una ruta que la requiere
- **THEN** el sistema MUST redirigir a `/login` y volver a la ruta original después de iniciar sesión

#### Scenario: Inicio visible sin sesión
- **WHEN** un visitante sin sesión abre `/`
- **THEN** el sistema MUST mostrar el Inicio con la opción "Iniciar sesión" en el header
- **AND** al elegir Mis Citas o Perfil MUST redirigir a `/login` y volver a esa sección después de iniciar sesión
- **AND** al elegir Reservar MUST abrir el paso 1 sin pedir sesión

#### Scenario: Pasos 1 a 3 de la reserva sin sesión
- **WHEN** un visitante sin sesión abre `/reservar`, `/reservar/servicio`, `/reservar/barbero` o `/reservar/horario`
- **THEN** el sistema MUST mostrar el paso sin redirigir a `/login` y sin exigir perfil completo
- **AND** un barbero que abre esas rutas MUST ir a su inicio

#### Scenario: Paso de pago sin sesión
- **WHEN** un visitante sin sesión abre `/reservar/pago`
- **THEN** el sistema MUST redirigir a `/login?redirect=%2Freservar%2Fpago`
- **AND** un cliente con sesión y sin perfil completo MUST ir a `/completar-perfil?redirect=%2Freservar%2Fpago`

#### Scenario: Rol equivocado
- **WHEN** un usuario abre una ruta de otro rol (por ejemplo, un cliente abre `/barbero/agenda`, o alguien sin acceso admin abre `/admin`)
- **THEN** el sistema MUST redirigirlo a su inicio: `/admin` si tiene acceso admin; si no, el inicio de su rol
- **AND** un barbero que abre el Inicio (`/`) MUST ir a su inicio

#### Scenario: Sesión en resolución
- **WHEN** la app todavía está comprobando si hay una sesión activa
- **THEN** MUST mostrar una pantalla de carga y NO SHALL redirigir hasta conocer el resultado

### Requirement: Retorno tras iniciar sesión
After signing in, the system SHALL return the user to the protected route that sent them to the login, when that route belongs to their role, and MUST ignore redirect targets outside the application. When the target is the booking payment step, login and sign-up SHALL tell the visitor that the chosen booking is kept.

#### Scenario: Volver a la sección pedida
- **WHEN** un cliente llega a `/login?redirect=%2Fcitas` e inicia sesión
- **THEN** el sistema MUST llevarlo a `/citas`

#### Scenario: Volver al pago de la reserva
- **WHEN** un visitante llega a `/login?redirect=%2Freservar%2Fpago` e inicia sesión, se registra o entra con Google (completando su perfil si falta)
- **THEN** el sistema MUST llevarlo a `/reservar/pago`
- **AND** el login y el registro MUST mostrar un aviso de que debe iniciar sesión para confirmar su reserva y que su elección se conserva

#### Scenario: Ruta de otro rol
- **WHEN** un cliente llega a `/login?redirect=%2Fbarbero%2Fagenda` e inicia sesión
- **THEN** el sistema MUST llevarlo al inicio de su rol (`/`)

#### Scenario: Destino externo
- **WHEN** el parámetro `redirect` apunta fuera de la aplicación (por ejemplo `//sitio-externo.com`)
- **THEN** el sistema MUST ignorarlo y llevar al usuario al inicio de su rol
