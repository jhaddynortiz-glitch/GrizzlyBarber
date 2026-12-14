## MODIFIED Requirements

### Requirement: Flujo de 4 pasos
The booking flow SHALL consist of: (1) service, (2) barber, (3) day and time block, (4) deposit payment, with a step indicator. The booking in progress SHALL survive a page reload during the session.

#### Scenario: Avance entre pasos
- **WHEN** el cliente completa la selección de un paso y pulsa "Continuar"
- **THEN** el sistema MUST avanzar al siguiente paso conservando las selecciones anteriores
- **AND** "Continuar" MUST estar deshabilitado mientras no haya selección

#### Scenario: Volver atrás
- **WHEN** el cliente vuelve a un paso anterior y cambia su elección
- **THEN** el sistema MUST descartar las selecciones posteriores que dependan de ella

#### Scenario: Recargar la página
- **WHEN** el cliente recarga la página en medio de la reserva
- **THEN** el sistema MUST conservar las selecciones ya hechas

#### Scenario: Entrar con un servicio elegido
- **WHEN** el cliente llega al paso 1 con un servicio elegido desde el Inicio
- **THEN** ese servicio MUST aparecer seleccionado si está activo y ofrecido por algún barbero activo

#### Scenario: Entrar con un barbero elegido
- **WHEN** el cliente llega al paso 1 con un barbero elegido desde el Inicio
- **THEN** el paso 1 MUST listar solo los servicios que ese barbero ofrece, con el precio de ese barbero
- **AND** el cliente MUST poder quitar ese filtro para ver todos los servicios

#### Scenario: Elección inválida
- **WHEN** el servicio o barbero recibido no existe o está inactivo
- **THEN** el sistema MUST ignorarlo y mostrar la lista completa sin selección

## ADDED Requirements

### Requirement: Paso 1 — Selección del servicio
Step 1 SHALL list the active services offered by at least one active barber, with photo, name, description and "from" price, allowing exactly one selection.

#### Scenario: Elegir un servicio
- **WHEN** el cliente toca un servicio
- **THEN** ese servicio MUST quedar seleccionado y cualquier otro deseleccionado
- **AND** "Continuar" MUST habilitarse

#### Scenario: Cambiar de servicio
- **WHEN** el cliente cambia el servicio y el barbero elegido no ofrece el nuevo servicio
- **THEN** el sistema MUST descartar el barbero, el día y la hora elegidos

#### Scenario: Error al cargar
- **WHEN** falla la lectura del catálogo
- **THEN** el paso 1 MUST mostrar un mensaje con "Reintentar"
