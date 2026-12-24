# Proposal: demanda-sin-leer-historial

Tarjeta Trello: **[admin] demanda-sin-leer-historial** (https://trello.com/c/qBATnMuz).

## Why

`getAdminDemand` (`functions/src/admin/demand.ts`) lee las citas y los horarios del período para calcular la ocupación, lo cual está bien. Pero para la **retención de clientes** (nuevos, recurrentes, sin volver y frecuencia de visitas) lee además **todas las citas completadas de la historia** en cada consulta. Cada vez que se abre la pestaña Demanda o se cambia el período, se vuelve a leer todo el historial, y el costo crece con cada corte que se completa.

## What Changes

- **Campos de visitas en `adminClients`:** por cliente se agregan la primera visita, la cantidad de días con visita, los días entre la primera y la última visita, y la lista de fechas de visita. Los mantienen los mismos disparadores que ya recalculan la fila.
- **Foto diaria de la retención:** nueva colección `retention_daily/{YYYY-MM-DD}`, solo del servidor y sin datos personales, con cuatro totales al cierre de cada día:
  - clientes con alguna visita;
  - clientes activos (con visita en los últimos 45 días);
  - suma de días entre visitas;
  - cantidad de intervalos entre visitas.
- **Trabajo nocturno:** cada noche, en hora de Bolivia, escribe la foto de ayer y rehace las de los 7 días anteriores. Así también cuentan los cortes que se marcan como completados con atraso.
- **`getAdminDemand` sin historial:**
  - si el período llega hasta hoy, calcula la retención con `count()` y `sum()` sobre `adminClients`;
  - si el período es pasado, lee 2 fotos diarias: la del último día y la del día anterior al comienzo.
  - En ambos casos son unas pocas lecturas, sin importar cuántas citas haya en la historia.
- **Mismos números:** los nuevos, recurrentes, sin volver, el total y la frecuencia salen iguales a los de hoy para el mismo período. Un test compara los dos cálculos.
- **Scripts:**
  - `backfill-admin-clients` (ya existe) agrega los campos de visitas a las filas existentes;
  - nuevo `backfill-retention-daily` arma las fotos de todos los días pasados, leyendo el historial una sola vez. Primero simula, se puede repetir y en prod pide confirmación.
- **Sin cambios visibles:** la pestaña Demanda se ve igual. La ocupación, los cupos y el cupón para horas flojas no cambian.

## Datos existentes y producción

- **Nada se modifica ni se borra:** no se tocan `appointments` ni `users`. Se agregan campos a `adminClients`, que es solo del servidor, y la colección nueva `retention_daily`.
- **Se puede revertir:** basta con volver a la versión anterior de `getAdminDemand`. Los campos y la colección nuevos se pueden dejar o borrar.
- **Prod:** queda para cuando el responsable lo pida (AGENTS §8). Hay que desplegar y después correr los dos scripts.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `admin`: el requisito "Resumen · Demanda del panel" exige calcular la retención sin leer el historial de citas, con los mismos números que hoy.

## Out of scope

- La ocupación y los cupos, que ya leen solo el período.
- "A un sello del premio", que ya usa `count()`.
- Las métricas de Caja y Conversión, que son la tarjeta `[admin] metricas-con-agregados-diarios`.
- Un caché de Demanda en el panel.

## Impact

- `functions/src/admin/clientIndex.ts` (campos de visitas), nuevo `functions/src/admin/retention.ts`, `functions/src/admin/demand.ts` y `functions/src/index.ts` (trabajo nocturno `snapshotRetention`).
- `firestore.rules` y `firestore.indexes.json`.
- `scripts/backfill-retention-daily.mjs`, `scripts/lib/` y `package.json`.
- `docs/producto.md` §8 y el registro de decisiones.
