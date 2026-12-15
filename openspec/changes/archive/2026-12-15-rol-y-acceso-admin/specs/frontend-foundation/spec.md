## MODIFIED Requirements

### Requirement: Marco de la aplicación por rol
Every screen of the client, barber and admin areas (including the Home shown to visitors) SHALL be rendered inside the application frame defined in Figma: a top header and a bottom navigation bar whose items depend on the user's role.

#### Scenario: Header
- **WHEN** se muestra cualquier pantalla del marco de cliente o barbero
- **THEN** el header MUST mostrar el logo, el texto "GRIZZLY BARBER" y el nombre del usuario, o el enlace "Iniciar sesión" si no hay sesión
- **AND** en pantallas que no son una pestaña principal MUST mostrar un botón "Volver"

#### Scenario: Header del admin
- **WHEN** se muestra cualquier pantalla del panel de administración
- **THEN** el header MUST mostrar el logo, el texto "GRIZZLY BARBER" y, encima, "SUPER ADMIN · " con el nombre de la sección actual en lugar del nombre del usuario
- **AND** en pantallas que no son una pestaña principal MUST mostrar un botón "Volver"

#### Scenario: Barra inferior del cliente
- **WHEN** un cliente navega por la app
- **THEN** la barra inferior MUST mostrar Inicio, Reservar, Mis Citas y Perfil, con la sección actual destacada en dorado y marcada como página actual para lectores de pantalla

#### Scenario: Barra inferior del barbero
- **WHEN** un barbero navega por la app
- **THEN** la barra inferior MUST mostrar Agenda, Caja y Perfil

#### Scenario: Barra inferior del admin
- **WHEN** un usuario con acceso admin navega por el panel
- **THEN** la barra inferior MUST mostrar Resumen, Barberos, Reservas, Usuarios y Negocio

#### Scenario: Carga diferida de pantallas
- **WHEN** el usuario abre una sección por primera vez
- **THEN** el código de esa pantalla MUST descargarse en ese momento y no en la carga inicial de la app
