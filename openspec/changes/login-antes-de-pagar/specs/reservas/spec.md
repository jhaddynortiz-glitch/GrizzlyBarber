## MODIFIED Requirements

### Requirement: Flujo de 4 pasos
The booking flow SHALL consist of: (1) service, (2) barber, (3) day and time block, (4) deposit payment, with a step indicator. The booking in progress SHALL survive a page reload during the session. Steps 1 to 3 SHALL work without a session; the system SHALL ask the visitor to sign in (and complete the profile) only when moving to step 4, keeping the selection.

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

#### Scenario: Elegir sin sesión
- **WHEN** un visitante sin sesión recorre los pasos 1, 2 y 3
- **THEN** el sistema MUST mostrar servicios, barberos, precios, días y horarios disponibles igual que a un cliente
- **AND** NO SHALL crear la cita ni retener el horario antes del paso 4

#### Scenario: Iniciar sesión antes del pago
- **WHEN** un visitante sin sesión pulsa "Continuar" en el paso 3
- **THEN** el sistema MUST llevarlo a iniciar sesión o registrarse y, al terminar (y completar su perfil si falta), MUST volver a `/reservar/pago`
- **AND** el servicio, barbero, fecha, hora y cupón elegidos MUST conservarse

### Requirement: Flujo guiado de cupones desde el Paso 1
The client or visitor SHALL enter or pre-apply a coupon code only in Step 1 (`/reservar/servicio` or via `?cupon=CODE`), see an active coupon banner across Steps 1, 2 and 3 with a "Quitar" action, and see non-matching services, barbers, days or hours visually dimmed (`opacity: 0.35`) and disabled. Matching services in Step 1 SHALL display the original price struck through next to the discounted price.

#### Scenario: Aplicar cupón en Paso 1 y filtrar Pasos 1, 2 y 3
- **WHEN** el cliente ingresa o llega con `?cupon=CODE` en el Paso 1 y el cupón es válido
- **THEN** Pasos 1, 2 y 3 MUST mostrar el banner superior con código, resumen y botón "Quitar"
- **AND** los servicios, barberos, días y horas que no cumplen las restricciones del cupón MUST mostrarse atenuados y deshabilitados

#### Scenario: Validación atómica y devolución de uso
- **WHEN** `createBooking` crea una cita con cupón
- **THEN** MUST validar todas las restricciones contra la fecha y hora de la cita, incrementar `usedCount` atómicamente si tiene `maxUses`, y decrementar `usedCount` si la cita expira, es liberada en Paso 4 o su pago QR es rechazado

#### Scenario: Cupón aplicado sin sesión
- **WHEN** un visitante sin sesión ingresa o llega con `?cupon=CODE` en el Paso 1
- **THEN** el sistema MUST validar el cupón sin el límite de usos por cliente y aplicarlo si es válido
- **AND** el límite por cliente MUST verificarse al crear la cita en el paso 4, ya con sesión
- **AND** un barbero NO SHALL poder validar cupones
