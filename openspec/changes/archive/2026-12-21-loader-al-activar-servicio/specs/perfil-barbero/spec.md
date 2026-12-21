# Delta Specification: `perfil-barbero` (`loader-al-activar-servicio`)

## ADDED Requirements

### Requirement: Indicador de carga al activar o pausar un servicio
When the barber toggles a service offering on or off in `/barbero/perfil` ("Mis servicios"), the circular toggle button for that service SHALL display a loading spinner and remain disabled until `setOffering` completes, and MUST restore the previous state and show an error message if it fails.

#### Scenario: Mostrar loader mientras se guarda la oferta
- **WHEN** el barbero pulsa el interruptor circular de un servicio en "Mis servicios"
- **THEN** ese botón MUST mostrar un indicador de carga (`aria-busy="true"` y spinner animado) y quedar deshabilitado mientras responde `setOffering`

#### Scenario: Error al activar o pausar servicio
- **WHEN** `setOffering` falla
- **THEN** el botón MUST quitar el loader, mantener el estado previo del servicio y mostrar el mensaje de error en pantalla
