## ADDED Requirements

### Requirement: Resumen · Caja del panel
El panel SHALL mostrar en `/admin` las pestañas Caja, Conversión y Demanda, y en Caja los ingresos del periodo elegido (Hoy, Semana o Mes, en hora de Bolivia) calculados en el servidor por la Cloud Function `getAdminSummary`, que solo responde a usuarios con acceso admin. Un ingreso es una cita `completed` del periodo, por su precio congelado; lo cobrado por QR es el adelanto pagado más el saldo cobrado por QR, y el resto es efectivo.

#### Scenario: Elegir el periodo
- **WHEN** el admin abre `/admin`
- **THEN** MUST ver la pestaña Caja activa, el selector Hoy · Semana · Mes (Mes por defecto) y el calendario del mes actual, con punto en los días que tienen cortes cobrados
- **AND** al tocar un día MUST mostrar ese día, la semana de lunes a domingo que lo contiene o su mes, según el modo
- **AND** NO SHALL poder elegir días futuros

#### Scenario: Entrada en bruto
- **WHEN** se carga el resumen de un periodo
- **THEN** MUST mostrar la entrada en bruto en Bs, los cortes cobrados, el promedio por cliente y la división QR / efectivo en Bs y %
- **AND** MUST mostrar la variación porcentual contra el periodo anterior equivalente (día, semana o mes anterior), en verde si sube y en rojo si baja, y NO SHALL mostrarla si el periodo anterior no tuvo ingresos

#### Scenario: Tarjetas de ticket, cortes y canceladas
- **WHEN** se carga el resumen
- **THEN** MUST mostrar el ticket promedio por cliente, los cortes divididos en app (reserva) y local (walk-in) y las canceladas del periodo con cuántas fueron "no llegó" (`no_show`)
- **AND** las reservas que el cliente soltó sin pagar (horario liberado o vencido) NO SHALL contar como canceladas

#### Scenario: Ingresos por semana y rendimiento por barbero
- **WHEN** se carga el resumen
- **THEN** MUST mostrar los ingresos y cortes de cada semana (lunes a domingo, recortada al mes) del mes del periodo, resaltando la de mayores ingresos
- **AND** MUST listar a los barberos activos ordenados por ingresos, con ingresos, % del total, cortes, rating y precio promedio

#### Scenario: Cálculo en el servidor
- **WHEN** un usuario sin acceso admin llama a `getAdminSummary`
- **THEN** la función MUST rechazarlo con `permission-denied`
- **AND** el navegador del admin NO SHALL leer las citas una por una para armar el resumen

#### Scenario: Carga, vacío y error
- **WHEN** el resumen está cargando, el periodo no tiene cortes o la función falla
- **THEN** MUST mostrar un esqueleto de carga, un estado vacío ("Sin cortes cobrados en este periodo") o un error con "Reintentar", sin datos de ejemplo del Figma

#### Scenario: Pestañas pendientes
- **WHEN** el admin elige Conversión o Demanda
- **THEN** la URL MUST pasar a `/admin?tab=conversion` o `/admin?tab=demanda` y mostrar "Pantalla en construcción" hasta que se implementen
