## ADDED Requirements

### Requirement: Indicador de carga estándar durante navegación diferida
The application SHALL display the standard `SplashScreen` loader when a client-side navigation to a lazily loaded route is in progress (`navigation.state === 'loading'`), preventing visual glitches or frozen views during chunk loading.

#### Scenario: Espera al cargar una ruta diferida
- **WHEN** el usuario navega dentro de la SPA a una ruta cargada de forma diferida (como `/terminos` o `/privacidad`) y el módulo tarda en resolverse
- **THEN** la aplicación MUST mostrar `SplashScreen` como indicador de carga mientras `navigation.state === 'loading'`
- **AND** MUST retirarlo automáticamente en cuanto la ruta destino termine de cargar
