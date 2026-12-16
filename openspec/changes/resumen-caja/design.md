## Context

`/admin` es hoy un marcador (rol-y-acceso-admin D3). La caja del barbero (`caja-y-cuentas`) ya resuelve periodo, calendario y QR vs efectivo, pero lee las citas del propio barbero desde el navegador. AD3 exige que las métricas del Resumen se calculen en el servidor. Figma: `12-5575`.

## Goals / Non-Goals

**Goals:** pestaña Caja completa, cálculo en una Cloud Function testeada, reutilizar el calendario y los criterios de la caja del barbero.

**Non-Goals:** Conversión, Demanda, acciones pendientes, rango libre, exportar.

## Decisions

### D1. `getAdminSummary({ mode, anchor, month })` en el servidor
- `requireAdmin`; Zod valida `mode ∈ day|week|month`, `anchor` y `month` con formato de fecha.
- Rangos en fechas "YYYY-MM-DD" (las citas guardan `date` en hora de Bolivia): periodo (día, semana lunes–domingo o mes que contiene `anchor`), periodo anterior equivalente y mes visible del calendario.
- Una sola consulta `appointments where date >= min and date <= max` sobre la unión de los tres rangos (índice de un solo campo, sin índice nuevo). Más `barbers` para nombre, rating y activos.
- Lógica pura en `functions/src/admin/summary.ts` (`periodRanges`, `buildSummary`) separada de la lectura, para testearla sin Firestore.
- Alternativa descartada: precalcular agregados con triggers. Para el volumen de una barbería (cientos de citas al mes) la lectura directa es barata y siempre exacta; se puede agregar caché después.

### D2. Qué se cuenta
- **Ingreso:** cita `completed` del periodo por su `price`. **QR** = adelanto pagado (`depositStatus === 'paid'`) + saldo si `balancePaymentMethod === 'qr'`; **efectivo** = el resto. Mismo criterio que `cashSummary` del barbero, para que ambas cajas cuadren.
- **Cortes:** citas completadas; **app** = `source !== 'walk_in'`, **local** = `walk_in`.
- **Ticket promedio / promedio por cliente:** ingreso ÷ cortes (redondeado a Bs).
- **Canceladas:** `cancelled` sin `cancellation.released` + `no_show`; se informa aparte el número de `no_show` ("no llegaron"). `expired` no cuenta.
- **Variación:** `(actual − anterior) / anterior`, redondeada a entero; `null` si el anterior es 0. Etiqueta: mes → "vs Nov"; semana → "vs sem. ant."; día → "vs ayer".
- **Semanas del mes:** semanas lunes–domingo recortadas al mes del periodo ("Sem 1" … hasta 6), con ingresos y cortes; la de más ingresos se resalta (si hay empate, la primera).
- **Por barbero:** barberos activos + los que tengan ingresos en el periodo aunque estén inactivos; ingresos, % del total, cortes, `rating` del documento del barbero, precio promedio. Orden: ingresos desc., luego nombre.
- **Días con punto:** fechas del mes visible con al menos una cita completada.

### D3. Frontend
- `src/services/adminSummaryService.ts`: `httpsCallable('getAdminSummary')` con tipos `AdminSummary`; mensajes de error como `adminCatalogService`.
- `AdminSummaryPage` en la ruta índice de `/admin`: pestañas con `useSearchParams` (`tab=conversion|demanda`; sin parámetro = Caja). Conversión y Demanda reutilizan `ComingSoon`.
- Estado local `mode` (Mes por defecto), `anchor` (hoy), `month`; reutiliza `periodRange`, `monthOf` y `CashCalendar` de la caja del barbero (con días futuros deshabilitados). Cada cambio vuelve a llamar a la función; se descartan respuestas viejas por clave.
- Componentes en `src/components/admin/summary/`: `GrossIncomeCard` (con barra QR/efectivo), `SummaryStats` (3 tarjetas), `WeeklyIncomeChart` (barras CSS, sin librería), `BarberPerformance` (barra apilada + filas).
- Colores solo con tokens: QR `primary`, efectivo `success`, canceladas `error`; barberos ciclan `primary`, `success`, `tertiary`, `outline`.
- Header: el eyebrow sigue siendo "Super Admin · Resumen" (el Figma dice "· Caja"; se mantiene el del marco común).

## Risks / Trade-offs

- Lecturas por consulta crecen con el volumen → aceptable hoy; si sube, agregados diarios con trigger.
- Las fechas del calendario usan la hora del dispositivo como la caja del barbero; el servidor solo recibe fechas.
- Un cambio de `price` no afecta el pasado porque la cita guarda su copia.
