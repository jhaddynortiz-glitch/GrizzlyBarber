# Spec Delta

## ADDED Requirements

### Requirement: Marco de la aplicación por rol
Every screen of the client and barber areas (including the Home shown to visitors) SHALL be rendered inside the application frame defined in Figma: a top header and a bottom navigation bar whose items depend on the user's role.

#### Scenario: Header
- **WHEN** se muestra cualquier pantalla del marco
- **THEN** el header MUST mostrar el logo, el texto "GRIZZLY BARBER" y el nombre del usuario, o el enlace "Iniciar sesión" si no hay sesión
- **AND** en pantallas que no son una pestaña principal MUST mostrar un botón "Volver"

#### Scenario: Barra inferior del cliente
- **WHEN** un cliente navega por la app
- **THEN** la barra inferior MUST mostrar Inicio, Reservar, Mis Citas y Perfil, con la sección actual destacada en dorado y marcada como página actual para lectores de pantalla

#### Scenario: Barra inferior del barbero
- **WHEN** un barbero navega por la app
- **THEN** la barra inferior MUST mostrar Agenda y Perfil
- **AND** NO SHALL mostrar secciones sin pantalla aprobada (Mi Sillón, Caja)

#### Scenario: Carga diferida de pantallas
- **WHEN** el usuario abre una sección por primera vez
- **THEN** el código de esa pantalla MUST descargarse en ese momento y no en la carga inicial de la app
