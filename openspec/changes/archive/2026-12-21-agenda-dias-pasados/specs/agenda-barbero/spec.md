# Delta Spec: agenda-barbero (`agenda-dias-pasados`)

## MODIFIED Requirements

### Requirement: Agenda del día
The barber SHALL see their schedule for the selected day (7 previous days, today and the next 9 days by default, starting on today, or a custom date range via date search) as 1-hour blocks within their shift, each showing the appointment or "free", with tabs All, Pending, Finished and Cancelled including counters.

#### Scenario: Ver agenda
- **WHEN** el barbero abre `/barbero/agenda`
- **THEN** el sistema MUST mostrar los bloques del día con cliente, servicio, duración, abono, nota del cliente e indicador de "1ª vez"
- **AND** MUST actualizarse en tiempo real cuando entra, se cancela o expira una cita

#### Scenario: Filtros
- **WHEN** el barbero elige "Todos", "Pendientes", "Finalizado" o "Cancelados"
- **THEN** el sistema MUST mostrar la jornada completa, las citas `confirmed`, las `completed` o las `cancelled` y `no_show` respectivamente
- **AND** cada pestaña MUST mostrar cuántas citas tiene

#### Scenario: Acceso a citas de otro barbero
- **WHEN** un barbero intenta leer citas de otro barbero
- **THEN** Firestore MUST rechazar la lectura

#### Scenario: Selector de día
- **WHEN** el barbero abre la agenda o cambia de día
- **THEN** el sistema MUST mostrar los **7 días anteriores, hoy y los 9 días siguientes** con la cantidad de citas y de bloques libres de cada uno
- **AND** **Hoy** MUST quedar seleccionado por defecto

#### Scenario: Bloque retenido por un pago en curso
- **WHEN** un cliente está pagando el adelanto de un bloque
- **THEN** la agenda MUST mostrar ese bloque como "Reservando…" sin datos de pago

#### Scenario: Primera visita
- **WHEN** el cliente de la cita no tiene citas completadas anteriores
- **THEN** la tarjeta MUST mostrar "1ª vez"

#### Scenario: Búsqueda por rango de fechas
- **WHEN** el barbero pulsa el botón de búsqueda de fechas y selecciona un rango (`Desde` – `Hasta`)
- **THEN** el sistema MUST cargar las citas del barbero en ese rango (hasta 31 días) y mostrar esos días en la tira de agenda
- **AND** MUST ofrecer un botón para limpiar el filtro y volver a la ventana habitual

#### Scenario: Cita pendiente en un día pasado
- **WHEN** el barbero selecciona un día pasado con citas en estado `confirmed`
- **THEN** la agenda MUST mostrar esas citas en "Todos" y "Pendientes" con las acciones **Cobrar / Confirmar** y **No se presentó / Cancelar** habilitadas
- **AND** los bloques pasados MUST NOT mostrar acciones de registrar *walk-in* ni bloquear/desbloquear hora

#### Scenario: Aviso no invasivo de citas pasadas sin cerrar
- **WHEN** existen citas de días anteriores en estado `confirmed` o `payment_review` dentro de la ventana consultada
- **THEN** la agenda MUST mostrar un banner superior no invasivo con la cantidad de citas pendientes de días pasados y un botón **Revisar** que navega al día pasado más antiguo con pendientes en la pestaña **Pendientes**
- **AND** `AgendaDayPicker` MUST marcar visualmente los días pasados que tienen citas sin finalizar (`pend.`)
