# Design: metricas-con-agregados-diarios

## Context

- **Caja:** `getAdminSummary` lee todas las citas de `ranges.query`, la unión del período, el período anterior, el mes del gráfico y el mes del calendario. Después llama a `buildSummary`, que es pura.
- **Conversión:** `getAdminConversion` lee `metrics_daily` del período (el embudo) y las citas del período, y llama a `buildConversion`, que es pura.
- **Barberos:** `listAdminBarbers` lee las citas del mes y suma los cortes y los ingresos `completed` por barbero.
- **Quitar el rol:** `previewRemoveBarber` y `removeBarberInDb` leen `slots where date >= hoy`, es decir, los horarios futuros de todos los barberos.

`metrics_daily/{YYYY-MM-DD}` ya existe: es solo del servidor y guarda los contadores del embudo, que se escriben con `merge` e `increment`.

## Goals / Non-Goals

**Goals:**

- Los días cerrados se leen de un agregado, un documento por día, y solo hoy y los días futuros se leen en vivo.
- Las cifras son las mismas.
- Quitar el rol lee solo los horarios que pueden cambiar el plan.

**Non-Goals:**

- Cambiar Demanda, porque su ocupación lee solo el período.
- Agregados por servicio o por hora, que ninguna de estas pantallas usa.
- Agregar un caché en el panel.

## Decisions

### D1. El agregado `metrics_daily/{día}.bookings`

`aggregateDay(appointments)` es pura y calcula, para las citas de un día:

| Campo | Contenido | Lo usa |
| :-- | :-- | :-- |
| `cuts`, `income` | cantidad y suma de `price` de las `completed` | Caja, Barberos |
| `qr`, `cash` | `split()` de cada `completed` | Caja |
| `walkIns` | `completed` con `source: 'walk_in'` | Caja |
| `barbers.{barberId}` | `{ cuts, income, name }` de las `completed` (`name` = `barberName` de la primera, en el orden de la consulta) | Caja, Barberos |
| `cancelled` | `cancelled` sin `cancellation.released` | Caja, Conversión |
| `noShows` | `no_show` | Caja |
| `qrConfirmed`, `qrUnpaid`, `qrExpired` | de las citas con adelanto que no son walk-in, con las mismas reglas que `buildConversion` | Conversión |
| `cancelledByBarber` | canceladas sin liberar con `cancellation.by: 'barber'` | Conversión |
| `reasons` | `[{ reason, count }]` de las canceladas sin liberar (motivo recortado o "Sin motivo") | Conversión |
| `valid` | no liberadas y no `expired` | Conversión |

- **Sin redondeo:** los montos se guardan sin redondear y se redondean al final, como hoy.
- **Motivos como lista:** `reasons` es una lista y no un mapa, porque un motivo es texto libre y no siempre sirve como clave.
- **Cómo se escribe:** `set({ bookings, bookingsUpdatedAt }, { mergeFields: ['bookings', 'bookingsUpdatedAt'] })`, que reemplaza solo esos dos campos sin tocar los contadores del embudo.

### D2. Cálculo de las pantallas a partir de los días

`buildSummary` y `buildConversion` reciben un `Map<día, DayBookings>` en vez de las citas.

- **Caja:**
  - el período, el período anterior y las semanas suman los días de su rango;
  - las fechas con punto del calendario son los días con `cuts > 0`;
  - la fila de cada barbero suma `barbers.{id}`.
- **Conversión:** los pagos QR y las cancelaciones suman los días del período; el embudo sigue igual.
- **Barberos:** los cortes y los ingresos del mes suman `barbers.{id}` de los días del mes.

**Test de comparación:** el cálculo anterior sobre las citas se copia en el test como referencia. Con un conjunto variado de citas, el resultado nuevo tiene que ser igual al anterior en cada pantalla y período.

### D3. Lectura de los días (`loadBookingDays`)

Para un rango `[from, to]` y `hoy`:

1. **Días cerrados** (`from … min(to, ayer)`): se leen los documentos de `metrics_daily` con `documentId` en el rango, a 1 lectura por día. Conversión ya los lee para el embudo, así que para ella no hay lecturas extra.
2. **Días cerrados sin `bookings`:** se agrupan los días seguidos y se hace una consulta de citas por grupo (`date >= a`, `date <= b`). Las citas se agregan en memoria y la cifra queda completa. Esto cubre los días anteriores a la carga y los que el trabajo nocturno todavía no cerró.
3. **Hoy y los días futuros** (`max(from, hoy) … to`): se hace una consulta de citas, que se agrega en memoria.

Caja usa `ranges.query`, que en el modo mes son unos 62 documentos de `metrics_daily` en vez de todas las citas de esos dos meses. Barberos usa el mes actual.

### D4. Mantenimiento

- **Disparador `aggregateBookingDay`** (`onDocumentWritten('appointments/{id}')`):
  - toma la fecha de antes y la de después de la escritura y se queda con las anteriores a hoy (hora de Bolivia);
  - si cambió algo que usa el agregado (estado, precio, adelanto y su estado, método de pago del saldo, origen, barbero, nombre del barbero, cancelación o fecha), lee las citas de ese día (`date ==`) y reescribe el agregado.
  - Las citas de hoy y futuras, que son casi todas las escrituras, no leen ni escriben nada.
- **Trabajo nocturno `closeBookingDays`:** `onSchedule('20 0 * * *', America/La_Paz)`. Rehace ayer y los 7 días anteriores leyendo sus citas, un día por consulta.
- **Ubicación:** todo vive en `functions/src/admin/dailyBookings.ts`. Ahí están `aggregateDay` y `bookingFieldsChanged`, que son puras, y `rebuildBookingDay`, `loadBookingDays` y `closeRecentDays`.

### D5. Carga de los días pasados (`scripts/backfill-bookings-daily.mjs`)

- **Qué lee:** todas las citas, una sola vez. Las agrupa por fecha.
- **Qué escribe:** `bookings` de cada día desde la primera cita hasta ayer, incluidos los días sin citas (con totales en 0), para que después no hagan falta consultas de respaldo.
- **Simulación primero:** escribe con `--apply`, y con `--prod` pide la confirmación de `confirm-prod`.
- **Idempotente:** solo toca el campo `bookings` de `metrics_daily`.

### D6. Quitar el rol de barbero

- Primero se leen las citas futuras del barbero quitado, que ya era la primera lectura.
- Con las fechas de las citas que se pueden mover, se leen solo esos días: `slots where date in [fechas]`, en grupos de 30.
- Si no hay citas por mover, no se leen horarios.
- **En la transacción** de `removeBarberInDb`, las lecturas son secuenciales (citas, después horarios) y todas van antes de las escrituras.
- **Por qué el plan no cambia:** `planReassignment` solo consulta horarios en las fechas de las citas que mueve.

## Risks / Trade-offs

- **Desfase del disparador:** un corte de un día pasado que se completa ahora tarda unos segundos en llegar al agregado.
- **Disparador fallido:** el agregado queda viejo hasta el próximo cambio de ese día o hasta el trabajo nocturno, si el día está dentro de los últimos 8. Volver a correr el script lo repara.
- **Un disparador más sobre `appointments`:** ahora hay tres: Clientes, Reservas y este. Para las citas de hoy y futuras termina sin lecturas.
- **El nombre del barbero en el respaldo:** si un barbero ya no está en `barbers`, el nombre sale de su primera cita del período, como hoy.
