## ADDED Requirements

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
