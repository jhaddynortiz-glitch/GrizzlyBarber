# Design: caja-y-cuentas

## D1 — Periodo

- Estado: `mode: 'day' | 'week' | 'month'`, `anchor: string` (fecha elegida, por defecto hoy) y `month` visible en el calendario.
- `periodRange(mode, anchor) → { from, to }`: el día mismo, de lunes a domingo, o del primero al último del mes.
- Al cambiar de mes con las flechas, el ancla pasa al día 1 de ese mes, o a hoy si es el mes actual.
- La consulta cubre la unión del mes visible y el periodo, porque una semana puede cruzar meses: `where('barberId','==',id)`, `where('date','>=',from)`, `where('date','<=',to)`. El estado `completed` se filtra en el cliente.

## D2 — Cálculo (`cashSummary`, puro)

Para cada cita `completed` dentro del periodo:

| Concepto | Monto |
|---|---|
| Ganado | `price` |
| QR / Transferencia | `depositAmount` (si `depositStatus` es `paid`) + saldo si `balancePaymentMethod === 'qr'` |
| Efectivo en mano | saldo si `balancePaymentMethod === 'caja'` |

- Saldo = `price − depositAmount pagado`.
- Si una cita no tiene método de saldo (datos viejos), el saldo cuenta como efectivo.
- Porcentajes = monto / total, redondeados a enteros; si el total es 0, ambos dan 0 %.
- **Detalle diario:** agrupa por `date` y devuelve `{ date, count, services: string[], total, net }`, ordenado del día más reciente al más antiguo.
- **Neto** = `round2(total × barberSharePercent / 100)`.
- Días con cortes del mes visible = conjunto de fechas, para los puntos del calendario.

## D3 — UI (Figma 795:7750)

- **Título:** "Caja y cuentas" (24 px 700). **Segmented pills** Día / Semana / Mes con `SegmentedTabs`, o pills propias con fondo `surface-low` y la activa en `surface-highest` con texto dorado.
- **`CashCalendar`:**
  - Tarjeta `surface-low` con borde `outline-variant` y radio 12. Encabezado "Mes Año" con botones redondos ‹ ›.
  - Columnas L M X J V S D; los días fuera del mes van atenuados.
  - Días del periodo: círculo dorado de 28 px con texto `background`. Hoy: anillo dorado. Días con cortes: punto dorado de 4 px.
  - No permite ir más allá del mes actual.
- **Totales:** dos tarjetas lado a lado.
  - "TOTAL GANADO" en `tertiary` 10 px, monto dorado de 36 px y "Bs".
  - "TOTAL CORTES" con número de 36 px y "serv.".
  - Montos con separador de miles (`es-BO`).
- **Métodos de cobro:** barra combinada de 8 px (QR dorado, efectivo `#D2AD71`), filas con ícono, nombre, "N% del volumen" y monto.
- **Detalle diario:**
  - Fila `surface` de radio 12, con el bloque de fecha (número y día abreviado), "Domingo 20 Oct", "3 cortes · Fade, Barba", "+420 Bs" dorado y "Neto 294 Bs".
  - Sin cortes en el periodo: "Aún no tienes cortes cobrados en este periodo."
- **Estados:** esqueleto al cargar; error con "Reintentar".

## D4 — Porcentaje del barbero

- `ShopInfo.barberSharePercent` es un número de 1 a 100 y vale 70 por defecto (`getShop`). El seed lo escribe en `business_config/shop` y lo valida.
- Si `getShop` falla o devuelve `null`, la pantalla usa 70.
