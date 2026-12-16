## Why

El dueño quiere ver qué horas y días se llenan y cuáles quedan flojos, y cuántos clientes vuelven, para decidir promociones. La pestaña Demanda del Resumen está "en construcción". Tarjeta de Trello: `[admin] resumen-demanda` (https://trello.com/c/ee7nUOkY). Figma: Resumen · Demanda `12-6103` (y hoja Configurar cupón `18-6531`).

## What Changes

- Pestaña **Demanda** del Resumen con el mismo periodo y calendario que Caja y Conversión, calculada por una Cloud Function nueva, **`getAdminDemand`** (solo admin, AD3).
- **Ocupación por hora** (09:00–20:00 × L–D): % de bloques ocupados sobre los bloques disponibles según la jornada de los barberos activos, sin contar las horas bloqueadas. Leyenda Flojo (< 45 %), Normal (45–79 %) y Lleno (80 %+).
- **Cupos libres vs ocupados** por día de la semana: % ocupado y bloques libres.
- **Retención de clientes:** recurrentes (última visita hace menos de 45 días), sin volver (más de 45 días) y nuevos del periodo; frecuencia promedio entre visitas y cuántos clientes están a 1 sello del premio.
- **"Crear cupón para horas flojas"**: lleva a Negocio › Cupones con los días y horarios flojos en la URL, para que la hoja Configurar cupón (`[admin] cupones`) los marque.

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `admin`: requisito nuevo "Resumen · Demanda del panel".

## Impact

- Functions: `functions/src/admin/demand.ts` (+ test) y `getAdminDemand` en `functions/src/index.ts`. Reutiliza `hoursOnDate` y `ruleForDate` de la reserva.
- Frontend: `src/services/adminDemandService.ts`, componentes `OccupancyGrid`, `WeekdaySlots`, `ClientRetention` y la pestaña en `AdminSummaryPage`.
- Sin cambios de modelo, reglas ni índices. Sin datos que cargar en prod.
- Docs: `docs/componentes.md`. Contrato de la URL para `[admin] cupones` (Andres) anotado en la spec.

## Fuera de alcance

- La hoja Configurar cupón en sí (`[admin] cupones`).
- Ocupación por barbero y proyección de días futuros.
