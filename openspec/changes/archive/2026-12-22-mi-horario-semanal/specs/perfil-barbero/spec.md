## ADDED Requirements

### Requirement: Configuración de horario semanal base desde el perfil
The barber profile SHALL provide a **"Mi horario semanal"** action below **"Bloqueos recurrentes"** that opens a bottom sheet for Monday through Sunday (`schedule`), letting the barber mark each weekday as working (`Desde` / `Hasta`) or rest (`Descansa`), so rest days start disabled by default each week.

#### Scenario: Guardar horario semanal base
- **WHEN** el barbero abre **"Mi horario semanal"**, apaga uno o más días (ej. Lunes y Domingo en `Descansa`), configura `Desde` y `Hasta` en los días activos y pulsa **"Guardar horario semanal"**
- **THEN** la Cloud Function `setWeeklySchedule` MUST validar el horario (`6 <= start < end <= 23`) y guardar `schedule` en `barbers/{barberId}`
- **AND** los días marcados como `Descansa` MUST aparecer por defecto con **"Trabajar este día"** apagado en el carrusel

#### Scenario: Aviso por citas activas futuras al cambiar el horario semanal
- **WHEN** el barbero pasa un día a descanso o recorta su horario dejando fuera citas activas futuras (`confirmed`, `awaiting_payment`, `payment_review`) o retenciones vigentes
- **THEN** el sistema MUST avisar antes de guardar indicando que las citas no se cancelan
- **AND** si confirma, MUST guardar `schedule` conservando las citas existentes
