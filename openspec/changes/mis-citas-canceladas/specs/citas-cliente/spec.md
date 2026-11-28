## MODIFIED Requirements

### Requirement: Mis Citas por pestañas
The client SHALL see their appointments in three tabs: Upcoming, Completed and Cancelled. The selected tab SHALL be reflected in the URL so it can be linked and survives a reload.

#### Scenario: Próximas
- **WHEN** el cliente abre la pestaña "Próximas"
- **THEN** el sistema MUST mostrar sus citas `confirmed` futuras ordenadas por fecha, con cuenta regresiva, barbero, servicio, dirección con "Ver mapa" y desglose de total, adelanto y saldo en caja
- **AND** cada cita MUST ofrecer "Cancelar cita"

#### Scenario: Completadas
- **WHEN** el cliente abre la pestaña "Completadas"
- **THEN** el sistema MUST mostrar sus citas `completed`, de la más reciente a la más antigua, con su valoración o el botón "Valorar corte"

#### Scenario: Canceladas
- **WHEN** el cliente abre la pestaña "Canceladas"
- **THEN** el sistema MUST mostrar sus citas `cancelled`, `expired` y `no_show` con el motivo y el estado del adelanto (devuelto o perdido)
- **AND** MUST ordenarlas de la más reciente a la más antigua, con una etiqueta "Cancelada", "Tiempo agotado" o "No asistió"

#### Scenario: Estado del adelanto en canceladas
- **WHEN** una cita cancelada tiene el adelanto `refund_pending`, `refunded` o `forfeited`, o expiró sin pago
- **THEN** el sistema MUST mostrar "Devolución en proceso", "Adelanto devuelto", "Adelanto perdido" o "Sin cobro" respectivamente, con el monto cuando corresponda

#### Scenario: Motivo y anticipación
- **WHEN** la cita fue cancelada por el cliente
- **THEN** el sistema MUST mostrar el motivo y las horas de anticipación con que se canceló

#### Scenario: Sin citas
- **WHEN** una pestaña no tiene citas
- **THEN** el sistema MUST mostrar un estado vacío con acceso a "Reservar"

#### Scenario: Cuenta regresiva
- **WHEN** una cita próxima empieza en más de un día, mañana, hoy o ya está en curso
- **THEN** el sistema MUST mostrar "En N días", "Mañana", "Hoy en N h" / "Hoy en N min" o "En curso" respectivamente

#### Scenario: Cita que termina
- **WHEN** la hora de fin de una cita próxima pasa mientras el cliente mira la lista
- **THEN** la cita MUST dejar de mostrarse en "Próximas"

#### Scenario: Pestaña en la URL
- **WHEN** el cliente abre `/citas?tab=canceladas`
- **THEN** el sistema MUST mostrar la pestaña "Canceladas" seleccionada
