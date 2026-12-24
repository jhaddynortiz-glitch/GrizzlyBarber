## MODIFIED Requirements

### Requirement: Resumen · Demanda del panel
La pestaña Demanda del Resumen (`/admin?tab=demanda`) SHALL mostrar, para el periodo elegido con el mismo selector y calendario de Caja, la ocupación, los cupos y la retención calculados por la Cloud Function `getAdminDemand`, que solo responde a usuarios con acceso admin. El periodo se considera solo hasta hoy (hora de Bolivia): los días futuros no cuentan. La función MUST NOT leer el historial completo de citas: la retención sale de agregados sobre `adminClients` y de las fotos diarias `retention_daily`, que mantiene el servidor.

#### Scenario: Ocupación por hora
- **WHEN** el admin abre la pestaña Demanda
- **THEN** MUST ver una grilla de 09:00 a 20:00 por lunes a domingo con el % de bloques ocupados en cada celda
- **AND** un bloque disponible MUST ser una hora dentro de la jornada de un barbero activo ese día (incluidos sus días extra), sin bloqueos recurrentes ni horas bloqueadas
- **AND** un bloque ocupado MUST ser uno disponible con una cita `payment_review`, `confirmed`, `completed` o `no_show` (incluidos walk-in y el segundo bloque de "2 personas")
- **AND** cada celda MUST pintarse Flojo (< 45 %), Normal (45–79 %) o Lleno (80 %+), con la leyenda debajo, y mostrar "—" si no hubo bloques disponibles

#### Scenario: Cupos libres vs ocupados
- **WHEN** se carga la pestaña
- **THEN** MUST mostrar por cada día de la semana el % ocupado y cuántos bloques quedaron libres, con el mismo color de la leyenda

#### Scenario: Retención de clientes
- **WHEN** se carga la pestaña
- **THEN** MUST contar a los clientes con al menos una cita completada hasta el fin del periodo (o hoy) y dividirlos en nuevos (primera visita dentro del periodo), recurrentes (no nuevos, última visita hace menos de 45 días) y sin volver (última visita hace 45 días o más), con cantidad y %
- **AND** MUST mostrar la frecuencia promedio en días entre visitas de los clientes con dos o más, y cuántos clientes tienen hoy un sello menos de los necesarios para el premio
- **AND** los walk-in sin cliente NO SHALL contar en la retención

#### Scenario: Retención sin leer el historial
- **WHEN** se calcula la retención de un periodo que llega hasta hoy
- **THEN** la función MUST obtenerla con consultas `count()` y `sum()` sobre `adminClients`, sin leer documentos de `appointments` fuera del periodo
- **WHEN** se calcula la retención de un periodo ya terminado
- **THEN** la función MUST leer la foto `retention_daily` del último día del periodo y la del día anterior a su comienzo
- **AND** en ambos casos los números MUST ser iguales a los que da el cálculo sobre todas las citas completadas, para el mismo periodo

#### Scenario: Foto diaria de la retención
- **WHEN** pasa la medianoche en hora de Bolivia
- **THEN** el servidor MUST escribir la foto de la retención de ayer y rehacer las de los 7 días anteriores
- **AND** cada foto MUST guardar solo totales, sin datos personales: clientes con visita, clientes activos en los últimos 45 días, la suma de días entre visitas y la cantidad de intervalos entre visitas
- **AND** las reglas de seguridad MUST negar a la app toda lectura y escritura de `retention_daily`

#### Scenario: Foto que falta
- **WHEN** falta la foto de un día posterior al comienzo de las fotos
- **THEN** la función MUST calcular la retención de ese periodo sobre las citas completadas, como antes, y dejar un aviso en el log

#### Scenario: Cupón para horas flojas
- **WHEN** el admin toca "Crear cupón para horas flojas"
- **THEN** MUST ir a `/admin/negocio?tab=cupones&dias=<días>&horas=<horas>`, donde `dias` son los días de la semana (0 = domingo … 6 = sábado) y `horas` las horas ("09:00"), separados por comas, cuya ocupación del periodo es Floja
- **AND** si no hay horas flojas MUST ir a `/admin/negocio?tab=cupones` sin parámetros

#### Scenario: Carga, vacío, error y acceso
- **WHEN** la pestaña está cargando, el periodo no tiene bloques disponibles o la función falla
- **THEN** MUST mostrar un esqueleto, un estado vacío o un error con "Reintentar"
- **AND** un usuario sin acceso admin que llame a `getAdminDemand` MUST recibir `permission-denied`
