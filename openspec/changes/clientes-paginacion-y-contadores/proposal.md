# Proposal: clientes-paginacion-y-contadores

Tarjeta Trello: **[admin] clientes-paginacion-y-contadores** (https://trello.com/c/4fbpLMzK).

## Why

En cada llamada, `getAdminClients` (`functions/src/admin/clients.ts`) lee todo esto y pagina en memoria:

- todas las cuentas de Firebase Auth;
- todos los `users`;
- todas las citas completadas y canceladas;
- todos los premios disponibles.

Abrir Usuarios, cambiar de filtro, buscar o pulsar "Ver más" vuelve a leer toda la base. El costo crece con cada cliente y cada cita.

## What Changes

- **Nueva colección `adminClients/{uid}`:**
  - Es un índice de clientes que escribe y lee solo el servidor; las reglas la cierran a la app.
  - Por cliente guarda los datos de la lista (nombre, correo, celular, código, proveedor, alta, perfil incompleto, sellos) y sus contadores (cortes, gastado, canceladas por el cliente, último corte, premios vigentes).
  - También guarda claves de búsqueda.
  - Decisión del 2026-12-22: colección aparte y no `users/{uid}`, para incluir las cuentas sin perfil sin hacer creer a la app que el perfil está completo.
- **Mantenimiento automático:** disparadores del servidor recalculan la fila de un cliente cuando cambian:
  - su cuenta (alta o baja en Auth);
  - su perfil (`users/{uid}`);
  - sus citas (solo si cambia algo que cuenta);
  - sus premios.
  - Un trabajo diario recalcula los premios que vencieron.
  - Asignar o quitar el rol de barbero actualiza la fila.
- **`getAdminClients` pagina en Firestore:**
  - `orderBy` + `limit(20)` + cursor `startAfter`; el cursor pasa de número a texto opaco.
  - Filtros y búsqueda son condiciones de la consulta, con índices compuestos.
  - Los totales de la cabecera salen de `count()`.
  - Cada página lee unos 20 documentos más los conteos, sin importar el tamaño de la base.
- **Búsqueda por inicio de palabra** (decisión del 2026-12-22):
  - nombre y correo por su inicio o el inicio de cada palabra, sin tildes ni mayúsculas;
  - celular por sus primeros dígitos, con o sin 591;
  - código `#GZ-` exacto.
  - Reemplaza al "contiene" actual.
- **Script `backfill-admin-clients`:**
  - Crea las filas de los clientes que ya existen, en dev y en prod.
  - Es solo aditivo: lee Auth, `users`, citas y premios, y escribe únicamente en `adminClients`.
  - Primero muestra un resumen en modo simulación. Es idempotente y se puede repetir.
- **Caché de la lista en el panel** (pico del 2026-12-23: unas 12.000 lecturas en una hora al recorrer el panel recién publicado):
  - El frontend guarda en memoria, durante la sesión, cada página ya pedida, según filtro, búsqueda y cursor.
  - Volver a Usuarios, repetir un filtro o una búsqueda no vuelve a llamar a `getAdminClients` mientras la respuesta tenga menos de 2 minutos.
  - Se invalida con el botón **Actualizar** y con las acciones del panel que cambian clientes (asignar o quitar barbero, marcar devolución).
- **Sin cambios visibles:** la UI muestra la misma información, filtros y orden. La ficha del cliente (`getAdminClient`) no cambia.

## Datos existentes y producción

- **Nada se modifica ni se borra.** El cambio no altera ni borra `users`, `appointments`, `rewards` ni las cuentas de Auth. Solo se agrega la colección `adminClients`.
- **Se puede revertir:** basta con volver a la versión anterior de `getAdminClients` y borrar `adminClients`.
- **Datos sensibles protegidos igual que `users`:** `adminClients` copia nombre, correo y celular. Las reglas niegan toda lectura y escritura desde la app, y solo el servidor la usa mediante `getAdminClients`, que exige acceso admin.
- **Prod solo con pedido explícito:** el script en prod se corre únicamente si el responsable lo pide en ese momento (AGENTS §8), después del deploy completo. Pide confirmación y antes hace una simulación sin escribir nada.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `admin`: "Lista de clientes del panel". Cambian la búsqueda (inicio de palabra), el cursor y el costo de lectura por página. Se suma el índice `adminClients`.

## Impact

- **Functions:**
  - `admin/clients.ts`: consulta paginada y totales con `count()`.
  - Nuevo `admin/clientIndex.ts`: construcción de la fila, claves de búsqueda y recálculo.
  - Disparadores nuevos: Auth create/delete (API v1), `users`, `appointments`, `rewards`, y el trabajo diario de premios.
  - `assignBarber` y `removeBarber` actualizan la fila.
- **Firestore:** índices compuestos en `firestore.indexes.json`; regla `adminClients` cerrada.
- **Scripts:**
  - `backfill-admin-clients.mjs` (dev y prod) y sus `npm run`.
  - `set-barber.mjs` y `reset-data.mjs` mantienen la fila.
- **Frontend:** `adminClientsService` y `AdminClientsPage` usan cursor de texto y el texto de ayuda de la búsqueda; `adminClientsService` guarda las respuestas en un caché de sesión con vigencia de 2 minutos, y la pantalla suma el botón **Actualizar**.
- **Docs:**
  - `docs/producto.md`: §8 modelo de datos (`adminClients`) y registro de decisiones.
  - `tasks.md`: incluye "cargar el dato en prod".
