# Design: clientes-paginacion-y-contadores

## Context

`listAdminClients` cruza en memoria cuatro lecturas completas: Auth `listUsers`, `users`, citas `completed`/`cancelled` y premios `available`. Después filtra, busca, ordena y corta 20 (`pageClients`).

La lógica de negocio ya es pura y está probada, y se reutiliza: `clientStats`, `clientBadge`, `clientTotals`, `toClientRecord` y `rewardAvailable`.

Un cliente es toda cuenta de Auth sin rol `barber`, tenga o no `users/{uid}`.

## Goals / Non-Goals

**Goals:**

- Cada página de la lista lee alrededor de 20 documentos más algunos `count()`.
- La información, los filtros, las insignias y el orden son los mismos de hoy.
- Las cuentas sin perfil siguen apareciendo.

**Non-Goals:**

- Cambiar la ficha del cliente (`getAdminClient`): lee un solo cliente.
- Cambiar otras pantallas del admin: son otras tarjetas.

## Decisions

### D1. Índice `adminClients/{uid}` solo del servidor

Esta colección y no `users/{uid}`, por dos razones:

- las cuentas sin perfil no tienen `users`;
- la app considera "perfil completo" a cualquier `users/{uid}` existente (`ProfileGate`), y las reglas de `users` validan los campos del perfil.

Las reglas quedan en `allow read, write: if false`.

Campos de cada documento:

| Campo | Contenido |
| :-- | :-- |
| `role` | `'client'` \| `'barber'` (los barberos quedan fuera de todas las consultas) |
| `name`, `email`, `phone`, `memberCode`, `provider` | datos de la lista |
| `createdAt` | `"YYYY-MM-DD"` en hora de Bolivia, `""` si falta |
| `incomplete` | `true` si no tiene `users/{uid}` |
| `stamps` | sellos actuales |
| `cuts`, `spent`, `cancelled` | contadores, con las mismas reglas que `clientStats` |
| `lastVisit` | `"YYYY-MM-DD"` del último corte, `""` si no tiene |
| `frequent` | `cuts >= 3` |
| `rewardExpiries` | ms de vencimiento de cada premio vigente; `0` = sin vencimiento |
| `rewardsNextExpiry` | el vencimiento más próximo, o `null` |
| `hasReward` | tiene al menos un premio vigente |
| `nameKey` | nombre sin tildes ni mayúsculas, para desempatar el orden |
| `searchKeys` | claves de búsqueda (D4) |
| `updatedAt` | fecha de la última actualización |

Siempre se escriben `lastVisit` y `createdAt`, aunque sea con `""`, porque Firestore omite de un `orderBy` los documentos que no tienen el campo.

### D2. Recalcular, no incrementar

Los disparadores de Firestore pueden entregarse más de una vez, y un `increment` duplicado descuadraría los contadores para siempre. Por eso cada evento **recalcula la fila completa** del cliente desde su fuente (`rebuildClientRow`: su cuenta de Auth, su `users`, sus citas `where clientId ==` y sus premios `where userId ==`, unas decenas de lecturas) y la reemplaza, de forma idempotente. Recalcular toda la fila, y no solo la parte afectada, es igual de barato a esta escala, evita filas a medias y repara cualquier desfase anterior. Lo que cambia entre disparadores es **cuándo** se recalcula:

- **Citas:** `onDocumentWritten('appointments/{id}')`. Solo actúa si cambia algo que cuenta para `clientStats`: el estado entra o sale de `completed` o de cancelada por el cliente, o cambian el precio, la fecha o el `clientId`. Las citas sin `clientId`, como los walk-ins, se ignoran.
- **Premios:** `onDocumentWritten('rewards/{id}')`. Recalcula al dueño del premio (antes y después de la escritura).
- **Perfil:** `onDocumentWritten('users/{uid}')`. Solo si cambia un dato que se copia a la fila: nombre, correo, celular, código, proveedor, alta o sellos, o si el perfil se crea o se borra (`incomplete`).
- **Cuenta:** `auth.user().onCreate` / `onDelete` (API v1 de `firebase-functions`, porque v2 solo ofrece disparadores bloqueantes que exigen Identity Platform). Al crear la cuenta, crea su fila (con `incomplete: true` si todavía no tiene perfil); al borrarla, borra la fila. Si una reconstrucción no encuentra la cuenta en Auth, también borra la fila.
- **Rol:** `assignBarber` pone `role: 'barber'` y `removeBarber` pone `'client'`, solo si la fila ya existe (`setClientRole`); un fallo ahí no deshace el cambio de rol, queda en el log. `set-barber.mjs` y `reset-data.mjs` hacen lo mismo desde los scripts.
- **Vencimiento de premios:** `onSchedule('10 0 * * *', America/La_Paz)` busca las filas con `rewardsNextExpiry <= ahora` y las recalcula.

Todo vive en `admin/clientIndex.ts`: la construcción pura (`buildClientRow`, `searchKeysFor`, `normalizeClientQuery`, `rewardFields`), los filtros de qué escrituras cuentan (`appointmentChangeUids`, `profileChanged`, `rewardChangeUids`), la escritura (`rebuildClientRow`, `setClientRole`, `refreshExpiredRewards`) y la lista paginada (`listAdminClients`). El script de carga usa la misma construcción, compilada en `functions/lib`. Las Functions nuevas son `indexClientOnAppointment`, `indexClientOnReward`, `indexClientOnProfile`, `indexClientOnSignup`, `unindexClientOnDelete` y `refreshClientRewards`.

_Alternativa descartada:_ actualizar los contadores dentro de cada Function que completa, cancela o crea premios. Son muchos puntos (completar, cancelar, cancelar por el barbero, inasistencia, liberar, expirar, revisar pago…) y es fácil olvidar uno. Los disparadores cubren cualquier escritura, incluso las de scripts.

### D3. Consulta paginada

Consulta base:

```
adminClients where role == 'client'
  [where frequent == true | where hasReward == true]
  [where searchKeys array-contains <clave>]
  orderBy lastVisit desc, createdAt desc, nameKey asc
  limit 21
```

- **Cursor:** el `uid` del último documento devuelto. La página siguiente lee ese documento (1 lectura) y usa `startAfter(snapshot)`, que desempata también por id.
- **Fin de la lista:** se piden 21 documentos para saber si hay más.
- **Premios vencidos:** con "Con premio", una fila cuyos premios vencieron hoy y que todavía no recalculó el trabajo diario se filtra en memoria por `rewardExpiries`. La página puede traer alguno menos, sin errores.

Totales con `count()`, que cobra 1 lectura por cada 1000 documentos contados:

| Total | Consulta |
| :-- | :-- |
| `total` | `role == 'client'` |
| `newThisMonth` | `role == 'client'` y `createdAt >= 'YYYY-MM-01'` |
| `withCuts` | `role == 'client'` y `cuts >= 1` |
| `returning` | `role == 'client'` y `cuts >= 2` |

`returningPct` se calcula como hoy.

Los índices compuestos se agregan en `firestore.indexes.json`.

### D4. Búsqueda por inicio de palabra (decisión del 2026-12-22)

`searchKeys` contiene, sin tildes ni mayúsculas y con un máximo de 30 caracteres por clave:

- **Nombre:** los prefijos de cada palabra y los del nombre completo, para que "juan pe" encuentre a "Juan Pepe".
- **Correo:** los prefijos del correo completo y de cada parte separada por `.`, `_`, `-` o `@`.
- **Celular:** los prefijos de los dígitos con el código de país (`59170…`) y sin él (los 8 dígitos nacionales).
- **Código:** el código completo y sin el prefijo (`gz-cp8x`, `cp8x`), sin prefijos parciales.

La consulta se normaliza igual:

- si parece un celular (`[+\d\s-]`), se buscan sus dígitos;
- si empieza con `#gz`, se busca el código sin `#`;
- si no, se busca el texto plegado, con espacios simples y recortado a 30 caracteres.

Son unas 150 claves por cliente. Es almacenamiento de índice, no lecturas.

### D5. Carga de los clientes existentes (`scripts/backfill-admin-clients.mjs`)

- **Qué lee:** Auth `listUsers`, `users`, citas y premios. Es la única vez que se lee todo.
- **Qué escribe:** las filas de `adminClients`, usando el mismo constructor puro (compilado desde `functions/lib`).
- **Simulación primero:** por defecto solo muestra cuántas filas crearía o actualizaría. Escribe con `--apply`.
- **Prod:** con `--prod` pide la confirmación de `confirm-prod`.
- **Idempotente:** sobreescribe la fila completa, de modo que también sirve para reparar.
- **No toca otras colecciones.**

`reset-data.mjs` (solo dev) conserva las cuentas y los perfiles, así que también conserva sus filas: al borrar las citas, los disparadores recalculan los contadores. A los barberos que pierden el rol les pone `role: 'client'`, y al final recuerda correr la carga si algo no cuadra.

### D6. Caché de la lista en el panel

Aunque cada página lea unos 20 documentos, el panel repite las mismas llamadas al navegar: el 2026-12-23, recorrer el panel recién publicado generó unas 12.000 lecturas en una hora (100 llamadas a Reservas, 71 a Resumen, 40 a Clientes). Por eso `adminClientsService` guarda las respuestas:

- **Clave:** filtro + consulta normalizada + cursor. La primera página y las siguientes se guardan por separado.
- **Dónde:** en memoria del módulo (`Map`), solo durante la sesión de la pestaña. No se guarda en `localStorage`, porque son datos personales.
- **Vigencia:** 2 minutos (`CLIENTS_CACHE_MS`). Pasado ese tiempo, la siguiente visita vuelve a pedir.
- **Invalidación:**
  - botón **Actualizar** en `AdminClientsPage`, que borra el caché y recarga la primera página;
  - `invalidateAdminClients()`, que llaman las acciones del panel que cambian clientes (asignar o quitar el rol de barbero; la devolución de un adelanto no cambia nada de la lista);
  - cerrar sesión, por cualquier vía: `signOutUser`, y `initSession` cuando la sesión pasa a null (otra pestaña, token vencido) o cambia de cuenta.
- **Pedidos repetidos:** si ya hay una llamada en curso con la misma clave, se reutiliza su promesa en lugar de lanzar otra.

La ficha del cliente (`getAdminClient`) no se guarda en caché: es una sola lectura y conviene verla al día.

_Alternativa descartada:_ el caché persistente de Firestore. No aplica, porque la lista llega por una Cloud Function y no por consultas del SDK.

El caché es un helper genérico, `src/lib/sessionCache.ts` (`createSessionCache`, `clearSessionCaches`), para reutilizarlo en Reservas (`[admin] reservas-paginacion-con-cursor`). `signOutUser` vacía todos los cachés.

## Risks / Trade-offs

- **Desfase breve:** los disparadores tardan unos segundos, así que un corte recién completado puede tardar un momento en verse en la lista. La ficha sí lee en vivo.
- **Disparadores fallidos:** si un disparador falla, la fila queda vieja hasta el siguiente evento de ese cliente. Se mitiga con el script de reparación, que es el mismo de la carga.
- **Dato personal duplicado:** `adminClients` copia nombre, correo y celular. Las reglas la cierran por completo y solo la lee `getAdminClients`, que exige acceso admin.
- **Datos de hasta 2 minutos:** con el caché, un cambio hecho por otro admin o por un disparador puede tardar hasta 2 minutos en verse en la lista. El botón **Actualizar** lo resuelve al instante.
- **Orden de despliegue:** primero el deploy (disparadores e índices), después el script. Así, lo que pase entre ambos queda cubierto por los disparadores, y el script completa el resto.
