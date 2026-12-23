## MODIFIED Requirements

### Requirement: Disponibilidad en el perfil
The barber profile SHALL show today and the configured booking window (`business_config/shop.bookingDays` - 1 following days) with their free slots and the hour blocks of the selected day, let the barber toggle **"Trabajar este día"** on any day, adjust custom date hours (**"Cambiar horario"**) on both working and rest days, and clearly separate recurring hour rules (**"Bloqueos recurrentes"**) from single-day hour blocking.

#### Scenario: Día inactivo
- **WHEN** el barbero desactiva **"Trabajar este día"** en un día
- **THEN** los clientes MUST NOT poder reservar ese día
- **AND** si el día tiene citas activas (`confirmed`, `awaiting_payment`, `payment_review`) o retenciones vigentes, el sistema MUST avisarle y conservarlas

#### Scenario: Bloquear una hora
- **WHEN** el barbero elige un bloque disponible y pulsa **"Bloquear HH:mm solo este día"** en la barra contextual
- **THEN** ese bloque MUST mostrarse "Inactivo" y dejar de ofrecerse a los clientes

#### Scenario: Bloque con cita o en pago
- **WHEN** el barbero intenta bloquear un bloque que ya tiene una cita o está retenido para pago
- **THEN** el sistema MUST rechazarlo sin tocar la cita

#### Scenario: Desbloquear
- **WHEN** el barbero elige un bloque inactivo puntual y pulsa **"Desbloquear HH:mm"** en la barra contextual
- **THEN** el bloque MUST volver a estar disponible

#### Scenario: Día de descanso semanal y día laboral con switch unificado
- **WHEN** el barbero selecciona un día de descanso semanal sin horario especial
- **THEN** el switch **"Trabajar este día"** MUST mostrarse apagado con el texto **"Descansas este día"**
- **AND** al seleccionarse un día laboral normal sin cambios, el switch **"Trabajar este día"** MUST mostrarse encendido con su horario habitual y el botón **"Cambiar horario"**

#### Scenario: Ampliar o reducir horario en cualquier día
- **WHEN** el barbero pulsa **"Cambiar horario"** en un día activo (laboral o de descanso), elige `Desde` y `Hasta` válidos y guarda
- **THEN** el servidor MUST guardar `extraDays[fecha]` (y quitar `fecha` de `blockedDates` si estaba inactiva)
- **AND** la grilla de horas MUST actualizarse inmediatamente con los bloques del nuevo rango

#### Scenario: Volver al horario habitual
- **WHEN** un día laboral tiene un horario especial guardado y el barbero pulsa **"Volver a horario habitual"**
- **THEN** el servidor MUST eliminar `extraDays[fecha]`
- **AND** el día MUST recuperar su horario semanal base

#### Scenario: Recortar horario con citas o retenciones activas
- **WHEN** el barbero recorta el horario dejando fuera citas activas (`confirmed`, `awaiting_payment`, `payment_review`) o retenciones vigentes en `slots`
- **THEN** el sistema MUST mostrar un aviso con las citas/retenciones afectadas indicando que no se cancelan
- **AND** si el barbero confirma, MUST guardar el recorte conservando todas las citas sin cancelarlas

#### Scenario: Apagar día mediante Cloud Function con limpieza de fechas pasadas
- **WHEN** el barbero apaga o enciende **"Trabajar este día"** en un día laboral
- **THEN** la app MUST ejecutar la operación a través de una Cloud Function que depure fechas pasadas de `blockedDates` y limpie `extraDays[fecha]` si se apaga

#### Scenario: Bloqueo puntual de hora separado de bloqueos recurrentes
- **WHEN** el barbero NO tiene ninguna hora seleccionada en la grilla
- **THEN** solo MUST mostrarse el botón fijo **"Bloqueos recurrentes"** (que abre la hoja de reglas semanales)
- **AND** cuando selecciona una hora libre o bloqueada puntualmente, MUST mostrarse la barra contextual **"Bloquear HH:mm solo este día"** (o **"Desbloquear HH:mm"**) junto a **"Soltar"**, manteniendo fijo el botón **"Bloqueos recurrentes"**

#### Scenario: Ventana dinámica y zona horaria de Bolivia
- **WHEN** `business_config/shop.bookingDays` está configurado (por ejemplo en 5 o 14 días)
- **THEN** el perfil y la agenda del barbero MUST mostrar exactamente esa ventana de días
- **AND** `scheduleLabel` MUST calcular "hoy" usando la hora de Bolivia (`America/La_Paz`)
