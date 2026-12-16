## Why

El dueño necesita ver en el panel cuánto entró a la barbería en un periodo, cómo se cobró y cuánto genera cada barbero. Hoy `/admin` es un marcador "en construcción" (rol-y-acceso-admin D3). Tarjeta de Trello: `[admin] resumen-caja` (https://trello.com/c/A9UxyYry). Figma: Resumen · Caja `12-5575`.

## What Changes

- `/admin` deja de ser un marcador: pestañas **Caja · Conversión · Demanda** (`?tab=`). Esta tarjeta hace **Caja**; Conversión y Demanda quedan "en construcción" para sus tarjetas.
- Selector **Hoy · Semana · Mes** y calendario del mes (se reutiliza `CashCalendar` de la caja del barbero). Los días con cortes cobrados llevan punto.
- **Entrada en bruto** del periodo con la variación contra el periodo anterior, cortes cobrados, promedio por cliente y barra **QR vs efectivo** (Bs y %).
- Tarjetas **Ticket promedio**, **Cortes** (app / local) y **Canceladas** (con cuántas no llegaron).
- **Ingresos por semana** del mes (barras; la mejor resaltada) y **Rendimiento por barbero** (ingresos, % del total, cortes, rating y precio promedio).
- Nueva Cloud Function `getAdminSummary` (solo con acceso admin, AD3): lee las citas del rango en el servidor y devuelve los totales. El cliente nunca lee las citas una por una.

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `admin`: requisito nuevo "Resumen · Caja del panel".

## Impact

- Functions: `functions/src/admin/summary.ts` (+ test), `getAdminSummary` en `functions/src/index.ts`.
- Frontend: `src/services/adminSummaryService.ts`, `src/pages/admin/AdminSummaryPage.tsx` (+ test), componentes en `src/components/admin/summary/`, ruta índice de `/admin` en `src/app/router.tsx`.
- Sin cambios de modelo de datos, reglas ni índices (consulta por `date` de un solo campo). Sin datos que cargar en prod.
- Docs: `docs/componentes.md`.

## Fuera de alcance

- Pestañas Conversión y Demanda (`[admin] resumen-conversion`, `[admin] resumen-demanda`).
- "Acciones pendientes" (QR por verificar, devoluciones): va con `[admin] reservas-y-cancelaciones`.
- Rango libre de fechas y exportar datos.
