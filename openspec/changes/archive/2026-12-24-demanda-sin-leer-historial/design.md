# Design: demanda-sin-leer-historial

## Context

`getAdminDemand` calcula la retención con `buildRetention(visits, period, reference, …)`. Toma todas las citas `completed` con `clientId` (`visits`), descarta las posteriores a `reference` y, por cliente, ordena sus fechas distintas. Con eso calcula:

| Valor | Definición actual |
| :-- | :-- |
| `total` | clientes con alguna visita ≤ `reference` |
| `newClients` | primera visita ≥ `period.from` |
| `recurring` | no nuevo y `reference − última < 45` días |
| `lapsed` | no nuevo y no recurrente |
| `frequencyDays` | promedio, redondeado, de los días entre fechas de visita consecutivas de todos los clientes |

`reference` es el último día contado del período: `period.to`, o hoy si el período llega hasta hoy. Un período dura como máximo un mes (31 días), así que `reference − period.from ≤ 30`.

`adminClients/{uid}` (clientes-paginacion-y-contadores) ya tiene `lastVisit` y lo recalculan los disparadores desde las citas del cliente.

## Goals / Non-Goals

**Goals:**

- La retención se calcula sin leer el historial de citas, con unas pocas lecturas.
- Da los mismos números que `buildRetention` para cualquier período.

**Non-Goals:**

- Cambiar la ocupación y los cupos, que ya leen solo el período.
- Cambiar "a un sello del premio" (`count()` sobre `users`).
- Agregar un caché en el panel.

## Decisions

### D1. Reescribir la retención con totales

Sea `R` = `reference`. Para cada cliente, sus fechas de visita distintas ≤ R son `d₁ < … < dₙ`. Entonces:

- **Clientes con visita:** `total(R)` = clientes con `d₁ ≤ R`.
- **Activos:** `active(R)` = clientes con `dₙ ≥ R − 44`, es decir, con su última visita a menos de 45 días.
- **Nuevos:** `newClients` = clientes con `from ≤ d₁ ≤ R` = `total(R) − total(from − 1)`.
- **Todo nuevo es activo:** su `dₙ ≥ d₁ ≥ from ≥ R − 30`. Por eso:
  - `recurring = active(R) − newClients`;
  - `lapsed = total(R) − active(R)`.
- **Frecuencia:** la suma de los intervalos de un cliente es `dₙ − d₁`. Entonces el promedio de todos los intervalos es `span(R) / gaps(R)`, con `span = Σ(dₙ − d₁)` y `gaps = Σ(n − 1)`. Si `gaps = 0`, es `null`.

Con eso, la retención depende solo de cinco totales: `total(R)`, `total(from − 1)`, `active(R)`, `span(R)` y `gaps(R)`. La función pura `retentionFromTotals` arma el objeto `Retention` a partir de ellos.

### D2. Campos de visitas en `adminClients`

`buildClientRow` agrega, desde las citas `completed` del cliente (las mismas que ya lee):

| Campo | Contenido |
| :-- | :-- |
| `firstVisit` | `"YYYY-MM-DD"` de la primera visita; `""` si no tiene |
| `visitDays` | cantidad de fechas de visita distintas |
| `visitSpan` | días entre la primera y la última visita |
| `visitDates` | fechas de visita distintas, ordenadas (la usa el trabajo nocturno, D4) |

`lastVisit` ya existe. Siempre se escriben, aunque sea vacíos, para que las consultas con rango no omitan la fila.

Los disparadores ya recalculan la fila cuando una cita entra o sale de `completed` o cambia de fecha. No hace falta un disparador nuevo.

### D3. Período que llega hasta hoy: agregados en vivo

Si `R` es hoy, todos los totales salen de agregados sobre `adminClients`, sin filtrar por rol, igual que hoy se cuenta todo `clientId`:

| Total | Consulta |
| :-- | :-- |
| `total(R)` | `count()` con `firstVisit > ""` y `firstVisit ≤ R` |
| `total(from − 1)` | `count()` con `firstVisit > ""` y `firstVisit ≤ from − 1` |
| `active(R)` | `count()` con `lastVisit ≥ R − 44` y `lastVisit ≤ R` |
| `span`, `visitDays` | `sum('visitSpan')` y `sum('visitDays')` con `firstVisit > ""` (una sola consulta `aggregate`) |

Entonces `gaps = Σ visitDays − total`. Cada consulta cobra 1 lectura por cada 1000 filas.

**Índices:** los `count()` filtran por un solo campo y usan los índices automáticos. La suma (`sum()` de `visitDays` y `visitSpan` con filtro sobre `firstVisit`) necesita el índice compuesto `adminClients (firstVisit, visitDays, visitSpan)` en `firestore.indexes.json`. Esto se detectó al desplegar en dev.

Si el período empieza después de hoy (no hay días contados), se mantiene el comportamiento actual: `R` = hoy y no hay nuevos.

### D4. Período pasado: fotos diarias `retention_daily`

Para un `R` pasado, los campos de `adminClients` ya no sirven: reflejan el estado de hoy, y algunos clientes tuvieron visitas después de `R`.

- **La foto:** `retention_daily/{YYYY-MM-DD}` = `{ total, active, span, gaps }` al cierre de ese día. Es solo del servidor y no tiene datos personales.
- **El documento `retention_daily/meta`:** `{ since }` guarda el primer día que tiene foto.
- **La lectura:** `getAdminDemand` lee la foto de `R` y la de `from − 1`, que son 2 lecturas.
- **Antes de `since`:** si el día es anterior a `since`, los totales son 0, porque no había visitas.
- **Foto que falta:** si falta la foto de un día posterior a `since`, o no existe `meta`, se usa el cálculo de siempre (`buildRetention` sobre las citas completadas) y se deja un `logger.warn`. Es un caso anómalo; el trabajo nocturno lo repara.

**Trabajo nocturno `snapshotRetention`:** `onSchedule('15 0 * * *', America/La_Paz)`, después de `refreshClientRewards`. Para cada día `D` desde ayer hasta 7 días antes (8 fotos):

- `total(D)`: `count()` con `firstVisit ≤ D`, exacto porque la primera visita es un dato histórico.
- `span(D)`, `gaps(D)` y `active(D)`: se parte de los agregados actuales y se corrigen con las filas de los clientes que tuvieron visitas después de `D`. Esas filas son las que tienen `lastVisit ≥ hoy − 8`; es una sola consulta, acotada a los clientes de la última semana. De cada una, `visitDates` dice cuánto aportaba al cierre de `D`.
- Escribe las 8 fotos. Rehacer los 7 días anteriores absorbe los cortes que se completan con atraso y las noches en que el trabajo falló.

Lógica pura en `functions/src/admin/retention.ts`:

- `retentionFromTotals`;
- `visitFields` (D2);
- `snapshotsFromVisits`, que arma las fotos de todos los días a partir de las fechas de visita de cada cliente y que usa el script;
- `correctedSnapshot`, para el trabajo nocturno.

La lectura y la escritura están en `getRetention` y `writeRecentSnapshots`.

_Alternativa descartada:_ leer una fila por cliente con visitas. Es más simple, pero el costo crece con la cantidad de clientes. El responsable eligió la foto diaria con agregados el 2026-12-24.

### D5. Carga inicial

- **`backfill-admin-clients` (ya existe):** se vuelve a correr para agregar los campos de D2 a las filas existentes. No cambia el script, porque usa el mismo `buildClientRow`.
- **`scripts/backfill-retention-daily.mjs` (nuevo):**
  - Lee una sola vez todas las citas completadas.
  - Arma con `snapshotsFromVisits` las fotos desde la primera visita hasta ayer, y escribe `meta.since`.
  - Si no hay visitas, `since` es ayer.
  - Por defecto solo simula y muestra cuántas fotos escribiría. Escribe con `--apply`, y con `--prod` pide la confirmación de `confirm-prod`.
  - Es idempotente y solo escribe en `retention_daily`.
- **Orden:** deploy, `backfill-admin-clients -- --apply` y después `backfill-retention-daily -- --apply`. Hasta que corran los scripts, los períodos pasados usan el cálculo de siempre (no hay `meta`) y los de hoy pueden dar de menos.

### D6. Reglas

`match /retention_daily/{day} { allow read, write: if false; }`, con su test de reglas.

## Risks / Trade-offs

- **Cuentas borradas:** el cálculo actual cuenta cualquier `clientId` de una cita completada, aunque su cuenta ya no exista. `adminClients` borra la fila al borrar la cuenta, así que esos clientes dejan de contar. Hoy no se borran cuentas; se documenta.
- **Cortes completados con más de 7 días de atraso:** no corrigen fotos más viejas. Volver a correr `backfill-retention-daily` las repara.
- **Visitas con fecha futura:** el cálculo actual las descarta. Un corte no se puede completar antes de su día, así que no deberían existir; los agregados en vivo las excluyen con `≤ R` cuando es posible.
- **Desfase de los disparadores:** un corte recién completado tarda unos segundos en llegar a `adminClients`.
- **Más tamaño de las filas:** `visitDates` crece con las visitas del cliente. Son decenas de fechas por cliente.
