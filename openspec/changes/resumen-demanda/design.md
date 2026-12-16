## Context

El Resumen ya tiene periodo, calendario, Caja y Conversión. La reserva ya sabe calcular la jornada de un barbero por fecha (`hoursOnDate`, días extra) y sus bloqueos recurrentes (`ruleForDate`); las horas bloqueadas sueltas son documentos `slots` con `status: 'blocked'`. Figma: `12-6103`.

## Goals / Non-Goals

**Goals:** ocupación y cupos con los mismos criterios de disponibilidad de la reserva, retención útil para promociones, cálculo en el servidor.

**Non-Goals:** la hoja de cupón, ocupación por barbero, proyección a futuro.

## Decisions

### D1. `getAdminDemand({ mode, anchor, month })`
- `requireAdmin`; reutiliza `parseSummaryInput` y `periodRanges`. El periodo se recorta a hoy (`laPazDateKey`); si empieza después de hoy, no hay datos.
- Lecturas: `barbers` (activos), `appointments` por `date` del periodo, `slots` por `date` del periodo con `status == 'blocked'` (filtrado en memoria), `appointments` con `status == 'completed'` (todas, para la retención), `users` con `loyalty.stamps == cutsRequired − 1` y `business_config/loyalty`.
- Lógica pura: `buildOccupancy(dates, barbers, appointments, blocked)` y `buildRetention(visits, reference, period, almostCount)`.

### D2. Ocupación y cupos
- Para cada fecha del periodo y cada barbero activo: bloques de 09:00 a 20:00 dentro de `hoursOnDate`, menos los de `ruleForDate` y las horas bloqueadas → **disponibles** por (día de la semana, hora).
- **Ocupados:** bloques disponibles con cita `payment_review | confirmed | completed | no_show` del barbero en `startTime` o `extraSlots`. Una cita fuera de la jornada no suma (no hay bloque disponible).
- Celda = `round(ocupados / disponibles × 100)`, o `null` sin disponibles. Nivel: `low` < 45, `normal` 45–79, `full` ≥ 80.
- Cupos por día de la semana: suma de la columna; libres = disponibles − ocupados.

### D3. Retención
- Visitas = citas completadas con `clientId`, agrupadas por cliente (fechas ordenadas). Referencia = fin del periodo recortado a hoy; solo cuentan visitas hasta la referencia.
- Nuevo = primera visita dentro del periodo. Si no: recurrente si la última visita fue hace < 45 días de la referencia; si no, sin volver.
- Frecuencia = promedio de los días entre visitas consecutivas de todos los clientes con 2+ visitas (redondeado). `null` si nadie tiene 2.
- A un sello: `users` con `loyalty.stamps == cutsRequired − 1` (hoy, no del periodo).

### D4. Horas flojas para el cupón
- Días flojos: columnas con % < 45 (con disponibles). Horas flojas: filas con % promedio < 45. URL: `/admin/negocio?tab=cupones&dias=2,3&horas=09:00,10:00`. Contrato para `[admin] cupones` anotado en la spec.

### D5. Frontend
- `AdminSummaryPage`: con `tab=demanda` pide `getAdminDemand` (misma clave de periodo).
- `OccupancyGrid` (tabla con `<th>` de días y horas, celdas con tonos `error`, `primary`, `success` a baja opacidad), `WeekdaySlots` (barras verticales), `ClientRetention` (donut SVG como Cancelaciones). Botón como `Link`.

## Risks / Trade-offs

- Leer todas las completadas crece con el tiempo → aceptable hoy (cientos al mes); más adelante, guardar primera y última visita en `users`.
- Un cambio de horario de un barbero se aplica también a fechas pasadas (no hay historial de horarios) → aceptable para una vista de tendencia.
