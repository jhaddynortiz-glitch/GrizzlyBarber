## MODIFIED Requirements

### Requirement: Redirección y rutas por rol
The system SHALL route each user to the area of their role and MUST block access to routes of other roles.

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
- **AND** al elegir Reservar, Mis Citas o Perfil MUST redirigir a `/login` y volver a esa sección después de iniciar sesión

#### Scenario: Rol equivocado
- **WHEN** un usuario abre una ruta de otro rol (por ejemplo, un cliente abre `/barbero/agenda`, o alguien sin acceso admin abre `/admin`)
- **THEN** el sistema MUST redirigirlo a su inicio: `/admin` si tiene acceso admin; si no, el inicio de su rol
- **AND** un barbero que abre el Inicio (`/`) MUST ir a su inicio

#### Scenario: Sesión en resolución
- **WHEN** la app todavía está comprobando si hay una sesión activa
- **THEN** MUST mostrar una pantalla de carga y NO SHALL redirigir hasta conocer el resultado

### Requirement: Asignación de roles
The base role (`role` claim: barber, or none for client) and the admin access (`admin: true` claim) SHALL only be assigned server-side with the administration scripts `set-barber` and `set-admin` (Admin SDK) and MUST NOT be writable by clients. Admin access is independent of the base role: each script MUST keep the claims the other one manages.

#### Scenario: Cliente intenta cambiar su rol
- **WHEN** un cliente intenta escribir el campo `role` de su documento
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Asignar el rol de barbero
- **WHEN** el responsable ejecuta `set-barber` con el correo de un usuario existente y el identificador de un barbero
- **THEN** el usuario MUST recibir el custom claim `role: 'barber'` y el barbero MUST quedar vinculado a ese usuario (`userId`)
- **AND** al volver a iniciar sesión, el usuario MUST entrar a la agenda del barbero

#### Scenario: Dar acceso admin
- **WHEN** el responsable ejecuta `set-admin` con el correo de un usuario existente, sea cliente o barbero
- **THEN** el usuario MUST recibir el claim `admin: true` y MUST conservar su rol base (`role`, `barberId`)
- **AND** al volver a iniciar sesión, el usuario MUST entrar a `/admin`

#### Scenario: Quitar el acceso admin
- **WHEN** el responsable ejecuta `set-admin` con `--remove` sobre un usuario con acceso admin
- **THEN** MUST quitarse solo el claim `admin` y el usuario MUST seguir con su rol base
- **AND** si el usuario no tenía acceso admin, el script MUST terminar con un error sin modificar nada

#### Scenario: Cambiar el rol de barbero de un admin
- **WHEN** el responsable ejecuta `set-barber` (o `--remove`) sobre un usuario con acceso admin
- **THEN** el usuario MUST conservar el claim `admin: true`

#### Scenario: Usuario o barbero inexistente
- **WHEN** el correo no corresponde a un usuario o el barbero no existe
- **THEN** el script MUST terminar con un error claro sin modificar nada

#### Scenario: Asignación en producción
- **WHEN** el responsable ejecuta `set-admin:prod`
- **THEN** el script MUST pedir confirmación explícita antes de modificar la cuenta de producción
