## MODIFIED Requirements

### Requirement: Ventana de reserva y bloques
Bookable days SHALL be today and the next 4 days; each day SHALL be divided into 1-hour blocks within the barber's shift, and each appointment MUST occupy exactly one block. Block start times SHALL be 09:00–13:00 for the morning shift and 14:00–20:00 for the afternoon shift.

#### Scenario: Días disponibles
- **WHEN** el cliente llega al paso 3
- **THEN** el sistema MUST mostrar hoy y los 4 días siguientes, con la cantidad de bloques libres de cada día
- **AND** MUST mostrar sin cupos los días no laborables o bloqueados del barbero

#### Scenario: Bloques de hoy
- **WHEN** el cliente elige el día de hoy
- **THEN** el sistema MUST mostrar solo los bloques cuya hora de inicio aún no pasó

#### Scenario: Bloque ocupado
- **WHEN** un bloque tiene una cita `awaiting_payment`, `confirmed` o un walk-in
- **THEN** el bloque MUST mostrarse como no disponible

#### Scenario: Bloques por turno
- **WHEN** el barbero trabaja en el turno de tarde
- **THEN** los bloques del día MUST empezar a las 14:00, 15:00, 16:00, 17:00, 18:00, 19:00 y 20:00

## ADDED Requirements

### Requirement: Bloques ocupados públicos
The system SHALL expose occupied blocks in a public `slots` collection without client personal data, with one document per barber, date and start time, so availability can be computed without reading other clients' appointments.

#### Scenario: Lectura sin datos personales
- **WHEN** un cliente consulta la disponibilidad de un barbero
- **THEN** el sistema MUST obtenerla de `slots` sin leer `appointments` de otros clientes
- **AND** los documentos de `slots` MUST NOT contener nombre, celular ni identificador del cliente

#### Scenario: Retención vencida
- **WHEN** un bloque está retenido para pago y su retención ya venció
- **THEN** el bloque MUST considerarse libre

#### Scenario: Escritura desde la app
- **WHEN** la app intenta escribir en `slots` sin una regla que lo habilite
- **THEN** Firestore MUST rechazar la escritura

### Requirement: Paso 3 — Selección de día y hora
Step 3 SHALL let the client pick one of the 5 bookable days and one free 1-hour block of the chosen barber, in 24-hour format, with live availability.

#### Scenario: Elegir día y bloque
- **WHEN** el cliente elige un día con cupos y un bloque libre
- **THEN** el bloque MUST quedar seleccionado y "Continuar" MUST habilitarse y llevar al paso 4

#### Scenario: Selección por defecto
- **WHEN** el cliente llega al paso 3 sin una elección vigente de día y hora
- **THEN** el sistema MUST seleccionar el día de hoy
- **AND** si hoy tiene bloques libres, MUST seleccionar el más cercano; si no, MUST dejar hoy sin horario y "Continuar" deshabilitado

#### Scenario: Volver al paso 3 con una elección vigente
- **WHEN** el cliente vuelve al paso 3 y su día y hora elegidos siguen libres
- **THEN** el sistema MUST conservarlos

#### Scenario: Día sin cupos
- **WHEN** un día no tiene bloques libres
- **THEN** el día MUST mostrarse deshabilitado

#### Scenario: El bloque elegido se ocupa
- **WHEN** el bloque seleccionado pasa a ocupado mientras el cliente está en el paso 3
- **THEN** el sistema MUST deseleccionarlo y avisar al cliente que elija otro horario

#### Scenario: Faltan pasos anteriores
- **WHEN** el cliente abre el paso 3 sin servicio o sin barbero elegido
- **THEN** el sistema MUST llevarlo al paso que falta
