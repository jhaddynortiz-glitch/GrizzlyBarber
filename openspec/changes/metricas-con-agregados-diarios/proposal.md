# Proposal: metricas-con-agregados-diarios

Tarjeta Trello: **[admin] metricas-con-agregados-diarios** (https://trello.com/c/zkqrKjx6).

## Why

Tres pantallas del panel leen en cada visita todas las citas del período:

- **Resumen · Caja** (`getAdminSummary`): lee las citas del período, del período anterior, del mes del gráfico y del mes del calendario. En el modo mes son unos 2 meses de citas por llamada.
- **Resumen · Conversión** (`getAdminConversion`): lee las citas del período.
- **Barberos** (`listAdminBarbers`): lee las citas del mes para los cortes y los ingresos de cada barbero.

Además, quitar el rol de barbero (`previewRemoveBarber` y `removeBarberInDb`) lee **todos los horarios futuros de todos los barberos**, aunque solo importen los días en que el barbero quitado tiene citas.

Con el pico del 2026-12-23 (unas 12.000 lecturas en una hora al recorrer el panel), estas pantallas son las que siguen leyendo citas en cada visita.

## What Changes

- **Agregado diario de citas:** en `metrics_daily/{YYYY-MM-DD}` se agrega el campo `bookings`, con los totales de las citas de ese día que usan las pantallas. No guarda datos personales:
  - cortes cobrados, ingresos, QR y efectivo, y walk-ins;
  - por barbero: cortes, ingresos y nombre;
  - canceladas, no-show, pagos QR (confirmados, sin pagar y vencidos), cancelaciones por quién y por motivo, y citas válidas.
- **Días cerrados desde el agregado, hoy y los días futuros en vivo:**
  - los días anteriores a hoy se leen de `metrics_daily`, un documento por día;
  - hoy y los días que vienen se calculan leyendo sus citas, que son pocas.
  - Si a un día cerrado le falta el agregado, se leen sus citas, así que nunca da un número incompleto.
- **Mantenimiento automático:**
  - un trabajo nocturno cierra el día de ayer y rehace los 7 anteriores;
  - un disparador recalcula el agregado de un día pasado cuando cambia una de sus citas, por ejemplo un corte que se completa con atraso. Las citas de hoy y del futuro no generan escrituras.
- **Script `backfill-bookings-daily`:** arma los agregados de los días pasados leyendo las citas una sola vez. Primero simula, se puede repetir y en prod pide confirmación.
- **Quitar el rol de barbero:** solo lee los horarios de los días en que el barbero quitado tiene citas por reasignar, en vez de todos los horarios futuros. El plan de reasignación es el mismo.
- **Mismas cifras:** Caja, Conversión y Barberos muestran los mismos números que hoy para el mismo período. Hay tests que comparan los dos cálculos.
- **Sin cambios visibles.**

## Datos existentes y producción

- **Nada se modifica ni se borra:** no se tocan las citas. Se agrega el campo `bookings` a `metrics_daily`, que es solo del servidor, y se escribe con `mergeFields`, así que el embudo de visitas no cambia.
- **Se puede revertir:** basta con volver a las versiones anteriores de las funciones. El campo nuevo se puede dejar.
- **Prod:** queda para cuando el responsable lo pida (AGENTS §8). Hay que desplegar y después correr el script.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `admin`: nuevo requisito "Agregados diarios de citas del panel", que agrupa las reglas de lectura de Caja, Conversión y Barberos. Otro nuevo, "Lecturas acotadas al quitar el rol de barbero", limita qué horarios se leen. Los requisitos de cada pantalla no cambian.

## Out of scope

- Resumen · Demanda: la ocupación ya lee solo el período y la retención se resolvió en `demanda-sin-leer-historial`.
- Agregados por servicio o por hora: ninguna de estas pantallas los usa. El embudo por servicio ya está en `metrics_daily`.
- Un caché del Resumen en el panel.

## Impact

- `functions/src/admin/summary.ts`, `conversion.ts` y `barbers.ts`; nuevo `functions/src/admin/dailyBookings.ts`; `functions/src/index.ts`, con el disparador `aggregateBookingDay` y el trabajo nocturno `closeBookingDays`.
- `scripts/backfill-bookings-daily.mjs`, `scripts/lib/` y `package.json`.
- `docs/producto.md` §8 y el registro de decisiones.
