# admin Specification

## Purpose

Panel de administración (Super Admin) de Grizzly Barber: quién puede entrar (acceso admin como permiso que se suma al rol de cliente o barbero), el marco del panel, qué puede leer el admin y cómo se registran sus acciones. Fuente: `docs/producto.md` §3, §4.4, §5.7 y §6.7.

## Requirements

### Requirement: Acceso al panel de administración

The system SHALL provide an administration panel under `/admin/**` that only users with the custom claim `admin: true` can open. Admin access is a permission added to the user's base role (client or barber), not a separate role: an admin MUST keep everything their base role allows. Admin access MUST only be granted or removed with the `set-admin` script (Admin SDK); there MUST NOT be any screen or callable to create admins.

#### Scenario: Admin inicia sesión
- **WHEN** un usuario con el claim `admin: true` inicia sesión, sea cliente o barbero
- **THEN** el sistema MUST llevarlo a `/admin`

#### Scenario: Usuario sin acceso admin abre el panel
- **WHEN** un cliente o un barbero sin el claim `admin: true` abre cualquier ruta `/admin/**`
- **THEN** el sistema MUST redirigirlo al inicio de su propio rol sin mostrar el panel

#### Scenario: Visitante abre el panel
- **WHEN** un visitante sin sesión abre una ruta `/admin/**`
- **THEN** el sistema MUST redirigir a `/login` y volver a esa ruta si quien inicia sesión tiene acceso admin

#### Scenario: Barbero que además es admin
- **WHEN** un barbero con acceso admin abre su agenda, su caja o su perfil
- **THEN** el sistema MUST mostrarlos como a cualquier barbero, y las Functions del barbero MUST aceptarlo
- **AND** si abre el Inicio o un área de cliente MUST ir a `/admin`

#### Scenario: Cliente que además es admin
- **WHEN** un cliente con acceso admin abre el Inicio, Reservar, Mis Citas o Perfil
- **THEN** el sistema MUST mostrarlos, y las Functions de cliente (reservar, pagar, cancelar, valorar) MUST aceptarlo
- **AND** si abre una ruta `/barbero/**` MUST ir a `/admin`

### Requirement: Marco del panel de administración

Every `/admin/**` screen SHALL be rendered inside the admin frame from Figma: a header with the eyebrow "SUPER ADMIN · <SECCIÓN>", the text "GRIZZLY BARBER" and the logo, and a bottom bar with the sections Resumen, Barberos, Reservas, Usuarios and Negocio. Sections without content yet MUST show the provisional "Pantalla en construcción" state.

#### Scenario: Navegación del admin
- **WHEN** un usuario con acceso admin navega por el panel
- **THEN** la barra inferior MUST mostrar Resumen, Barberos, Reservas, Usuarios y Negocio, con la sección actual destacada en dorado y marcada como página actual para lectores de pantalla
- **AND** el header MUST mostrar "SUPER ADMIN · " seguido del nombre de la sección actual

#### Scenario: Cambiar entre el panel y el área del rol base
- **WHEN** un usuario con acceso admin está en su Perfil (cliente o barbero)
- **THEN** MUST ver "Panel de administración", que lleva a `/admin`
- **AND** en Negocio del panel MUST ver "Ir a mi agenda" (barbero) o "Ir a la app de cliente" (cliente)
- **AND** un usuario sin acceso admin NO SHALL ver esos enlaces

#### Scenario: Cerrar sesión del admin
- **WHEN** el admin pulsa "Cerrar sesión" en Negocio
- **THEN** el sistema MUST terminar la sesión y volver al Inicio público, como en las demás áreas

### Requirement: Permisos de lectura del admin

Firestore and Storage rules SHALL let a user with admin access read appointments, users, coupons, rewards, payments and payment receipts of any user or barber. Every write performed for the admin MUST go through Cloud Functions that validate the claim; the rules MUST NOT allow the admin to write any collection directly, including `business_config`.

#### Scenario: Admin lee citas y usuarios
- **WHEN** un usuario con acceso admin lee una cita de cualquier cliente o barbero, o el documento de cualquier usuario
- **THEN** Firestore MUST permitir la lectura

#### Scenario: Cliente lee datos de otro
- **WHEN** un cliente o un barbero sin acceso admin intenta leer citas, usuarios, cupones o pagos que no le corresponden
- **THEN** Firestore MUST rechazar la lectura

#### Scenario: Escritura directa de configuración
- **WHEN** cualquier usuario, incluido el admin, intenta escribir en `business_config` desde la app
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Admin ve un comprobante
- **WHEN** un usuario con acceso admin abre el comprobante de pago de cualquier cita
- **THEN** Storage MUST permitir la lectura

### Requirement: Registro de acciones del admin

Cloud Functions that act for the admin SHALL validate the `admin: true` claim with a shared helper and MUST record each action in the server-only collection `adminLog` with `adminId`, `action`, `target`, `at` (server time) and `details`. No client, admin included, MUST be able to read or write `adminLog` directly.

#### Scenario: Llamada sin acceso admin
- **WHEN** una Function de admin recibe una llamada sin sesión o de un usuario sin el claim `admin: true`
- **THEN** MUST rechazarla (`unauthenticated` o `permission-denied`) sin modificar nada

#### Scenario: Acción registrada
- **WHEN** una Function de admin completa una acción
- **THEN** MUST quedar un documento en `adminLog` con quién, qué, sobre qué y cuándo

#### Scenario: Acceso directo al registro
- **WHEN** cualquier usuario intenta leer o escribir `adminLog` desde la app
- **THEN** Firestore MUST rechazarlo
