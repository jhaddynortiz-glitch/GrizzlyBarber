# reservas Specification

## Purpose
Flujo de reserva del cliente en 4 pasos con bloques de 1 hora, retención del horario y adelanto del 20%. Fuente: `docs/producto.md` §4.2, §5.2, §6.1, §6.3 y §6.4.

## Requirements

### Requirement: Flujo de 4 pasos
The booking flow SHALL consist of: (1) service, (2) barber, (3) day and time block, (4) deposit payment, with a step indicator.

#### Scenario: Avance entre pasos
- **WHEN** el cliente completa la selección de un paso y pulsa "Continuar"
- **THEN** el sistema MUST avanzar al siguiente paso conservando las selecciones anteriores
- **AND** "Continuar" MUST estar deshabilitado mientras no haya selección

#### Scenario: Volver atrás
- **WHEN** el cliente vuelve a un paso anterior y cambia su elección
- **THEN** el sistema MUST descartar las selecciones posteriores que dependan de ella

### Requirement: Ventana de reserva y bloques
Bookable days SHALL be today and the next 4 days; each day SHALL be divided into 1-hour blocks within the barber's shift, and each appointment MUST occupy exactly one block.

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

### Requirement: Retención del horario y no solapamiento
When entering step 4 the system SHALL create the appointment in `awaiting_payment`, holding the block for 10 minutes; two appointments MUST NOT occupy the same block of the same barber. The payment deadline of the appointment and the hold of the block MUST be the same instant, calculated server-side.

#### Scenario: Dos clientes eligen el mismo bloque
- **WHEN** dos clientes intentan reservar el mismo bloque del mismo barbero al mismo tiempo
- **THEN** solo uno MUST obtener la reserva
- **AND** el otro MUST recibir un aviso y volver a elegir horario

#### Scenario: Plazo de 10 minutos
- **WHEN** el cliente entra al paso 4 y se crea la cita
- **THEN** el plazo de pago y la retención del bloque MUST vencer 10 minutos después de la creación
- **AND** la cuenta regresiva del paso 4 MUST partir de 10:00

#### Scenario: Vence el tiempo de pago
- **WHEN** pasan 10 minutos sin que el cliente informe el pago
- **THEN** la cita MUST pasar a `expired` y el bloque MUST liberarse

#### Scenario: Pago informado antes de vencer
- **WHEN** el cliente informa el pago y la cita pasa a `payment_review` antes de que venzan los 10 minutos
- **THEN** la cita MUST NOT vencer por tiempo y el bloque MUST seguir ocupado

### Requirement: Adelanto del 20%
The deposit SHALL be 20% of the price of the chosen barber's offering, calculated server-side; confirmation MUST come only from the payment provider notification.

#### Scenario: Pago confirmado
- **WHEN** el proveedor de pago notifica el pago del adelanto dentro del plazo
- **THEN** la cita MUST pasar a `confirmed`, con `depositStatus: 'paid'` y un código `#GB-XXXXX`
- **AND** el cliente MUST ver el pase de turno

#### Scenario: El cliente pulsa "Ya realicé la transferencia"
- **WHEN** el cliente pulsa el botón sin que haya notificación del proveedor
- **THEN** el sistema MUST mostrar "Verificando pago" y NO SHALL confirmar la cita

#### Scenario: Proveedor simulado en desarrollo
- **WHEN** la app corre con el proveedor simulado
- **THEN** MUST existir una forma de simular "pago recibido" y "pago vencido" que no esté disponible en producción

### Requirement: Cancelación por el cliente
A client SHALL be able to cancel a confirmed appointment giving a mandatory reason; the deposit is refunded if cancelled more than 2 hours before the start, otherwise it is forfeited.

#### Scenario: Cancelación con más de 2 horas
- **WHEN** el cliente cancela con más de 2 horas de anticipación
- **THEN** la cita MUST pasar a `cancelled` con `depositStatus: 'refunded'` y el bloque MUST liberarse

#### Scenario: Cancelación con 2 horas o menos
- **WHEN** el cliente cancela con 2 horas o menos de anticipación
- **THEN** la cita MUST pasar a `cancelled` con `depositStatus: 'forfeited'`
- **AND** antes de confirmar el sistema MUST advertir que perderá el adelanto

### Requirement: Liberar el horario al salir del pago
While the appointment is `awaiting_payment`, without a reported payment and with time left, leaving step 4 through in-app navigation SHALL ask the client for confirmation; confirming MUST release the hold server-side before navigating. Leaving the app or the browser MUST NOT release the hold.

#### Scenario: Navegación interna con el horario retenido
- **WHEN** el cliente, en el paso 4 con la cita en `awaiting_payment` y sin pago informado, vuelve a un paso anterior, toca "Volver", usa la flecha atrás del navegador, la navegación inferior o cualquier enlace interno
- **THEN** el sistema MUST mostrar el aviso "Si sales de este paso, perderás el horario reservado" con las acciones "Quedarme" y "Salir y liberar horario"
- **AND** NO SHALL navegar hasta que el cliente elija

#### Scenario: Quedarme
- **WHEN** el cliente elige "Quedarme"
- **THEN** el aviso MUST cerrarse, el cliente MUST seguir en el paso 4 y la cita MUST NOT cambiar

#### Scenario: Salir y liberar horario
- **WHEN** el cliente elige "Salir y liberar horario"
- **THEN** el servidor MUST pasar la cita a `cancelled`, marcada como liberada por el cliente, y MUST liberar sus bloques
- **AND** solo después el sistema MUST navegar a la ruta elegida
- **AND** al volver al paso 3 ese horario MUST mostrarse disponible

#### Scenario: Falla al liberar
- **WHEN** la liberación falla por un error de red o del servidor
- **THEN** el cliente MUST seguir en el paso 4 con un mensaje de error y la opción de reintentar

#### Scenario: Solo el dueño y solo citas en espera de pago
- **WHEN** se pide liberar una cita de otro cliente, o una cita que no está en `awaiting_payment`, o que ya tiene el pago informado
- **THEN** el servidor MUST rechazar la liberación sin cambiar la cita
- **AND** repetir la liberación de una cita ya liberada MUST NOT fallar ni cambiar nada

#### Scenario: Salir de la app o del navegador
- **WHEN** el cliente cambia a la app de su banco u otra app, cambia de pestaña del navegador o bloquea el teléfono
- **THEN** el sistema MUST NOT mostrar el aviso ni liberar el horario
- **AND** al volver, el paso 4 MUST seguir mostrando la cuenta regresiva

#### Scenario: Recargar o cerrar la pestaña
- **WHEN** el cliente recarga o cierra la pestaña con el horario retenido
- **THEN** el navegador MUST mostrar su aviso nativo de salida
- **AND** el horario MUST NOT liberarse en ese momento (vence al cumplirse el plazo)

#### Scenario: Sin horario retenido
- **WHEN** la cita está en `payment_review`, `confirmed` o `expired`, o el plazo ya venció
- **THEN** salir del paso 4 MUST NOT mostrar el aviso ni liberar nada
