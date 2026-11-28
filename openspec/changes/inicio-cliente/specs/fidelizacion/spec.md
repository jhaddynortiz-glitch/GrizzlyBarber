## MODIFIED Requirements

### Requirement: Visualización de la tarjeta
The client SHALL see their stamps out of 5 and available rewards on the Home and the Profile. Until rewards exist, the Home SHALL show only the stamps.

#### Scenario: Progreso
- **WHEN** el cliente tiene 3 sellos
- **THEN** el sistema MUST mostrar "3 de 5 cortes · te faltan 2 para tu servicio gratis"

#### Scenario: Cliente nuevo
- **WHEN** el perfil del cliente aún no tiene sellos registrados
- **THEN** el Inicio MUST mostrar "0 de 5 cortes"

#### Scenario: Visitante
- **WHEN** no hay sesión
- **THEN** el Inicio MUST NOT mostrar la tarjeta de fidelización
