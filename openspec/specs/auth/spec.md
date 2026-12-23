# auth Specification

## Purpose
Registro, inicio de sesión y control de acceso por rol (cliente, barbero) con Firebase Auth. Fuente: `docs/producto.md` §4.1, §5.1 y §7.

## Requirements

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

### Requirement: Inicio de sesión
The system SHALL allow users to sign in with email and password or with a Google account.

#### Scenario: Login con email
- **WHEN** el usuario ingresa credenciales válidas
- **THEN** el sistema MUST iniciar la sesión y redirigir según su rol

#### Scenario: Credenciales incorrectas
- **WHEN** el usuario ingresa un email o contraseña incorrectos
- **THEN** el sistema MUST mostrar un mensaje genérico sin indicar cuál de los dos es incorrecto

#### Scenario: Primer ingreso con Google
- **WHEN** un usuario entra con Google por primera vez
- **THEN** el sistema MUST crear `users/{uid}` con `role: 'client'`
- **AND** MUST pedir celular y aceptación de términos antes de permitir reservar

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

### Requirement: Cierre de sesión
The system SHALL let any signed-in user sign out from their profile.

#### Scenario: Cerrar sesión
- **WHEN** el usuario pulsa "Cerrar sesión"
- **THEN** el sistema MUST terminar la sesión y redirigir a `/login`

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

### Requirement: Recordarme
The login screen SHALL let the user choose whether the session persists after closing the browser.

#### Scenario: Recordarme marcado
- **WHEN** el usuario inicia sesión con "Recordarme en este equipo" marcado
- **THEN** la sesión MUST seguir activa al cerrar y volver a abrir el navegador

#### Scenario: Recordarme desmarcado
- **WHEN** el usuario inicia sesión con "Recordarme en este equipo" desmarcado
- **THEN** la sesión MUST terminar al cerrar la pestaña o el navegador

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

### Requirement: Preservación del borrador de registro al consultar documentos legales
The registration screen (`/registro`) SHALL preserve the user's in-progress form values in memory when navigating to `/terminos` or `/privacidad` and returning, and MUST clear the draft once registration completes.

#### Scenario: Volver a Crear Cuenta sin perder los datos escritos
- **WHEN** un visitante en `/registro` escribe su nombre, celular, correo o contraseña, abre "Términos de Servicio" o "Política de Privacidad" y vuelve mediante "Volver" o "Entendido, volver"
- **THEN** el formulario de `/registro` MUST conservar los valores que el visitante había ingresado previamente

#### Scenario: Limpieza del borrador al completar el registro
- **WHEN** el visitante completa el registro exitosamente (por correo o completando perfil tras Google)
- **THEN** el sistema MUST limpiar el borrador en memoria del formulario de registro
