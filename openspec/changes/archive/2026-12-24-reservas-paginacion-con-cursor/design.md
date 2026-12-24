# Design: reservas-paginacion-con-cursor

## Context

`listAdminBookings` lee todas las citas con estado `confirmed`, `payment_review`, `completed`, `cancelled`, `no_show` o `expired`. Después aplica en memoria `isListable`, el filtro, `matchesBooking`, el orden `byRecency` y el corte de 20 (`pageBookings`). El cursor es la posición en esa lista.

La lógica de la fila ya es pura y está probada, y se reutiliza: `toBookingRow`, `isListable`, `isIncident` y `incidentCounts`.

"Listable" no se puede expresar como una consulta sobre `appointments`: depende de `cancellation.released` y de si un adelanto tardío quedó por devolver. Por eso hace falta guardar el resultado ya calculado.

`clientes-paginacion-y-contadores` resolvió el mismo problema en Usuarios con el índice `adminClients`, disparadores y el caché `src/lib/sessionCache.ts`. Este cambio sigue el mismo patrón.

## Goals / Non-Goals

**Goals:**

- Cada página lee unos 20 documentos más dos `count()`, sin importar el tamaño del historial.
- La tarjeta, los filtros y el orden son los mismos de hoy.
- Repetir una vista del panel dentro de 2 minutos no llama a la Function.

**Non-Goals:**

- Cambiar `reviewPayment`, `markRefundDone` o la tarjeta de la cita.
- Optimizar Demanda, las métricas o Mis citas: son otras tarjetas.

## Decisions

### D1. Índice `adminBookings/{appointmentId}` solo del servidor

Es una colección aparte y no campos nuevos en `appointments`, por dos razones:

- `appointments` la leen el cliente y el barbero, y sus reglas validan qué campos se escriben;
- un disparador que escribe sobre el mismo documento que lo dispara se vuelve a disparar, y también dispara `indexClientOnAppointment`.

Las reglas quedan en `allow read, write: if false`.

**Solo existen las filas listables.** Si una cita no es listable (`awaiting_payment`, vencida o liberada sin adelanto por devolver), no tiene fila o se le borra. Así las consultas no necesitan una condición `listed == true` y las reservas en curso, que son las escrituras más frecuentes, no generan escrituras en el índice.

Campos de cada documento:

| Campo | Contenido |
| :-- | :-- |
| todos los de `AdminBookingRow` | la fila que muestra la tarjeta (`toBookingRow`), sin el `id` |
| `incident` | `isIncident(row)` |
| `searchKeys` | claves de búsqueda (D4) |
| `updatedAt` | fecha de la última actualización |

`date` (`"YYYY-MM-DD"`) y `startTime` (`"HH:mm"`) ya ordenan bien como texto. `paymentReport.reportedAt` se guarda como texto ISO, igual que lo devuelve hoy la función.

### D2. Disparador `indexBookingOnAppointment`

`onDocumentWritten('appointments/{id}')`:

1. Calcula la fila (con `toBookingRow` + `isListable`) del documento antes y después de la escritura. Si las dos son iguales, no hace nada: por ejemplo, cambios en campos que la tarjeta no muestra o una reserva `awaiting_payment` que sigue sin ser listable.
2. Si cambió, **vuelve a leer la cita** (1 lectura) y escribe la fila a partir de ese dato actual: la reemplaza si es listable y la borra si no lo es o si la cita ya no existe.

Leer el estado actual, en vez de usar el `after` del evento, hace la escritura idempotente y tolerante al orden: si dos eventos de la misma cita llegan repetidos o desordenados, los dos escriben el estado más reciente.

Todo vive en `functions/src/admin/bookingIndex.ts`:

- construcción pura: `buildBookingRow`, `bookingSearchKeys`, `normalizeBookingQuery`;
- filtro: `bookingRowChanged(before, after)`;
- escritura: `rebuildBookingRow(db, id)`;
- lista paginada: `listAdminBookings`.

El script de carga usa la misma construcción, compilada en `functions/lib`.

_Alternativa descartada:_ actualizar el índice dentro de cada Function que cambia una cita (reservar, pagar, revisar, cancelar, completar, liberar, expirar, devolver…). Son demasiados puntos y es fácil olvidar uno. El disparador cubre cualquier escritura, incluso las de scripts.

### D3. Consulta paginada

```
adminBookings
  [where incident == true | where status == 'cancelled' | where status == 'no_show']
  [where searchKeys array-contains <clave>]
  orderBy date desc, startTime desc
  limit 21
```

- **Cursor:** el id de la última cita devuelta. La página siguiente lee ese documento (1 lectura) y usa `startAfter(snapshot)`, que también desempata por id. Si el documento ya no existe, responde `failed-precondition` ("La lista cambió. Pulsa Actualizar."). Si la cita cambió de filtro, por ejemplo una incidencia ya resuelta, el cursor sigue sirviendo, porque su fecha y su hora no cambian.
- **Fin de la lista:** se piden 21 documentos para saber si hay más.
- **Conteos** con `count()`, que cobra 1 lectura por cada 1000 documentos contados:
  - `paymentReview`: `status == 'payment_review'`;
  - `refundPending`: `depositStatus == 'refund_pending'`.
- **Entrada:** `cursor` pasa a ser `string` (vacío para la primera página). Un número de un cliente con la versión vieja en caché se rechaza como `invalid-argument`. La web recarga al detectar una versión nueva (`[infra] recuperar-error-de-version-tras-deploy`).

Índices compuestos en `firestore.indexes.json`, todos con `date desc, startTime desc` al final:

- sin filtro;
- `incident`;
- `status`;
- `searchKeys` (array-contains);
- `searchKeys` + `incident`;
- `searchKeys` + `status`.

### D4. Búsqueda por inicio de palabra (decisión del 2026-12-24)

`searchKeys` guarda las claves sin tildes ni mayúsculas, con un máximo de 30 caracteres por clave:

- **Cliente y barbero:** los prefijos del nombre completo y los de cada palabra, para que "juan pe" encuentre a "Juan Pérez".
- **Código:** los prefijos del código sin `#` (`gb-abcde` → `g`, `gb`, `gb-`, `gb-a`…) y los del código sin `gb-` (`a`, `ab`…). Así se mantiene la búsqueda actual por el comienzo del código, con o sin prefijo.

La consulta se normaliza igual: se pliega, se colapsan los espacios, se quita un `#` inicial y se recorta a 30 caracteres.

Son unas 60 claves por cita. Es almacenamiento de índice, no lecturas.

Los prefijos se generan con un helper común extraído de `searchKeysFor` (`clientIndex.ts`), para no duplicar el plegado.

### D5. Carga de las citas existentes (`scripts/backfill-admin-bookings.mjs`)

- **Qué lee:** todas las `appointments`, una sola vez.
- **Qué escribe:** las filas de las citas listables y borra las filas de las que no lo son. Usa el mismo constructor puro.
- **Simulación primero:** por defecto solo muestra cuántas filas crearía, actualizaría o borraría. Escribe con `--apply`.
- **Prod:** con `--prod` pide la confirmación de `confirm-prod`.
- **Idempotente:** reemplaza la fila completa, de modo que también sirve para reparar.
- **No toca otras colecciones.**

Scripts de npm: `backfill-admin-bookings` y `backfill-admin-bookings:prod`, que compilan `functions` antes, como los de clientes.

`reset-data.mjs` (solo dev) borra las citas; sus disparadores borran las filas. Además borra `adminBookings` directamente, para no depender de que los disparadores terminen.

### D6. Caché de Reservas en el panel

Usa `createSessionCache` de `src/lib/sessionCache.ts`, igual que Usuarios (clientes-paginacion-y-contadores D6):

- **Clave:** filtro + consulta normalizada + cursor.
- **Vigencia:** 2 minutos (`BOOKINGS_CACHE_MS`). Un pedido igual que ya está en curso se reutiliza.
- **Resumen:** `fetchIncidentCounts` usa la misma clave que la primera página de Incidencias sin búsqueda. Abrir el Resumen y después Reservas, o al revés, hace una sola llamada.
- **Invalidación (`invalidateAdminBookings()`):**
  - botón **Actualizar** en `AdminBookingsPage`, que además recarga la primera página;
  - `onChanged` de `PaymentReviewPanel` (confirmar o rechazar un pago);
  - `markRefundDone` correcto;
  - cerrar sesión: `clearSessionCaches` ya vacía todos los cachés.
- Los cambios hechos fuera del panel (un barbero que cancela o completa una cita) se ven al vencer los 2 minutos o al pulsar **Actualizar**.

UI: el botón **Actualizar** reutiliza el mismo estilo que el de `AdminClientsPage` (botón secundario pequeño con el ícono `RefreshCw` de Lucide, tokens de `tailwind.config`), junto al título. No cambia el resto de la pantalla, que es mobile-first como hoy.

## Risks / Trade-offs

- **Desfase breve:** el disparador tarda unos segundos, así que una cita recién confirmada o cancelada puede tardar un momento en aparecer en la lista.
- **Disparador fallido:** si un disparador falla, la fila queda vieja hasta el próximo cambio de esa cita. Se mitiga con el script, que también repara.
- **Búsqueda más estricta:** "ere" ya no encuentra a "Pérez". Es la misma regla de Usuarios, decidida por el responsable el 2026-12-24.
- **Datos de hasta 2 minutos:** con el caché, un pago que informa un cliente puede tardar hasta 2 minutos en verse en Incidencias. **Actualizar** lo resuelve al instante.
- **Orden de despliegue:** primero el deploy (disparador e índices; los índices pueden tardar unos minutos en construirse), después el script. Hasta que corra el script, la lista de un entorno solo muestra las citas que cambiaron después del deploy.
