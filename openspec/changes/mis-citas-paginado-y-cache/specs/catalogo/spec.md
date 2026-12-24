## ADDED Requirements

### Requirement: Catálogo en memoria durante la sesión
The app SHALL keep the active services and barbers in memory for 5 minutes after reading them, and SHALL reuse them on every screen that shows the catalog during that time. The memory SHALL be cleared when the signed-in barber or admin changes the catalog and when the session is closed.

#### Scenario: Navegar entre pantallas
- **WHEN** el cliente pasa del Inicio a la reserva y a Mis citas dentro de los 5 minutos
- **THEN** el sistema MUST NOT volver a leer servicios ni barberos

#### Scenario: Cambio del catálogo
- **WHEN** el barbero guarda su oferta, crea un servicio o edita su perfil, o el admin cambia un servicio o un barbero
- **THEN** la siguiente pantalla que muestre el catálogo MUST leerlo de nuevo

#### Scenario: Error al leer
- **WHEN** falla la lectura del catálogo
- **THEN** el error MUST NOT guardarse y "Reintentar" MUST volver a leer
