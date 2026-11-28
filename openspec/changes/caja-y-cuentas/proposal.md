# Proposal: caja-y-cuentas

> Tarjeta de Trello: [`[barbero] caja-y-cuentas`](https://trello.com/c/muDNPZPi) · Épica: Barbero · Figma: "Caja y cuentas" (795:7750), barra `Barbero-menu` (723:12133)

## Why

El barbero no tiene forma de ver cuánto ganó. Hoy tiene que sumar a mano las citas que cobró. El Figma agrega la pantalla "Caja y cuentas" y una pestaña "Caja" en su barra.

## What Changes

- **Barra del barbero** (Figma `Barbero-menu`): **Agenda · Caja · Perfil**.
- **Pantalla "Caja y cuentas"** (`/barbero/caja`), solo con las citas **completadas** del propio barbero:
  - **Periodo:** pestañas **Día / Semana / Mes** y un calendario mensual con flechas de mes anterior y siguiente.
    - Tocar un día elige ese día, su semana (lunes a domingo) o su mes, según la pestaña.
    - Los días del periodo elegido se pintan en dorado; hoy lleva un anillo dorado; los días con cortes llevan un punto.
  - **Total ganado** (Bs) y **Total cortes** del periodo.
  - **Métodos de cobro:** barra combinada y dos filas con monto y % del volumen.
    - **QR / Transferencia:** adelantos más saldos cobrados por QR.
    - **Efectivo en mano:** saldos cobrados "en caja" (decisión del responsable).
  - **Detalle diario del periodo:** una fila por día con cortes (más reciente primero), con "N días activos".
    - Cada fila muestra fecha, cantidad de cortes y servicios, **"+total Bs"** y **"Neto X Bs"**.
- **Neto** = total × **porcentaje del barbero** (decisión del responsable).
  - Es configurable en `business_config/shop.barberSharePercent`; si falta, se usa **70 %**.
  - El seed lo valida (1–100).
- **Datos:** consulta en vivo de `appointments` por `barberId` y rango de fechas del periodo visible (índice compuesto `barberId` + `date`). No se agregan Functions.

**Fuera de alcance:** exportar a Excel o PDF, gastos o egresos, cierre de caja diario, comisión distinta por barbero.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Caja y cuentas del barbero".

## Impact

- **Frontend:** `navItems` (pestaña Caja), ruta `/barbero/caja` con guard de barbero; `cashService` (lectura y cálculo puro `cashSummary`) + tests; `CashPage` y componentes `CashCalendar`, `PaymentMethodsCard`, `DailyEarningsList`.
- **Datos:** `business_config/shop.barberSharePercent` (seed y `ShopInfo`); índice `appointments (barberId, date)` en `firestore.indexes.json`.
- **Deploy:** `npm run deploy:backend` (índice) y `deploy:hosting`; `npm run seed` para el porcentaje.
