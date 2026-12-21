# Delta Specification: `catalogo` (`servicios-de-varios-bloques`)

## ADDED Requirements

### Requirement: Duración variable de servicios hasta 360 minutos
The system SHALL allow barbers and administrators to configure service base durations and barber offering durations between 30 and 360 minutes (with quick presets `30`, `60`, `120` min and custom numeric input in `OfferingSheet`, and stepper up to `360` min in `ServiceFormSheet`), and MUST copy the resulting duration and required blocks to new appointments without modifying existing ones.

#### Scenario: Configurar duración larga en OfferingSheet
- **WHEN** el barbero crea un servicio o edita su oferta en `/barbero/perfil` eligiendo `120 min` o ingresando una duración válida entre `30` y `360` minutos
- **THEN** `createService` y `setOffering` MUST aceptar la duración y mostrar en la hoja cuántos bloques de 1 hora ocupa (`Math.ceil(duration / 60)`)

#### Scenario: Rechazo de duración fuera de rango
- **WHEN** se envía una duración menor a `30` o mayor a `360` minutos (o no entera)
- **THEN** el servidor MUST rechazar la operación sin guardar
