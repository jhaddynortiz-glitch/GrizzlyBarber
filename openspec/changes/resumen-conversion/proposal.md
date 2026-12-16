## Why

El dueño necesita saber en qué paso de la reserva se pierden los clientes, cómo terminan los pagos QR, qué servicios miran sin reservar y por qué se cancela. Hoy no se mide nada de la web (AD6) y la pestaña Conversión del Resumen está "en construcción". Tarjeta de Trello: `[admin] resumen-conversion` (https://trello.com/c/nuVyJiT1). Figma: Resumen · Conversión `12-5832`.

## What Changes

- **Contadores diarios sin datos personales** en `metrics_daily/{YYYY-MM-DD}` (AD6): visitas al Inicio, servicio elegido (paso 1), barbero elegido (paso 2), día y hora elegidos (paso 3), citas confirmadas, vistas por servicio y reservas por servicio.
- Los pasos los informa la web a una Cloud Function nueva, **`trackFunnelEvent`**, que funciona con y sin sesión y cuenta **cada paso una sola vez por sesión y día** (no se puede inflar escribiendo directo). Las **confirmadas** y las reservas por servicio las cuenta el servidor con un trigger sobre `appointments`.
- Pestaña **Conversión** del Resumen (mismo periodo y calendario que Caja), calculada por una función nueva, **`getAdminConversion`** (solo admin, AD3):
  - "De cada 100 visitas, N reservan" y **embudo de 5 pasos** con cantidades, % y caída entre pasos.
  - **Resultado de pagos QR**: confirmados, sin pagar (horario liberado) y expirados, con %.
  - **Servicios: vistos vs reservados** con % y botón **"Crear cupón gancho"**.
  - **Motivos de cancelación** (donut con % y totales) y quién canceló (cliente / barbero).

## Capabilities

### New Capabilities
<!-- ninguna -->

### Modified Capabilities
- `admin`: requisitos nuevos "Medición del embudo de la web" y "Resumen · Conversión del panel".

## Impact

- Functions: `functions/src/metrics/funnel.ts` (+ test), `functions/src/admin/conversion.ts` (+ test); `trackFunnelEvent`, `countConfirmedBooking` (trigger) y `getAdminConversion` en `functions/src/index.ts`.
- Reglas: `metrics_daily` y sus sesiones sin lectura ni escritura desde la app (solo servidor).
- Frontend: `src/services/funnelService.ts` (envío sin bloquear la UI), llamadas en Inicio, `ServicesMenu` y pasos 1–3; `src/services/adminConversionService.ts`; pestaña Conversión en `AdminSummaryPage` con componentes en `src/components/admin/summary/`.
- Datos: los contadores empiezan en cero desde el deploy; no hay histórico ni datos que cargar en prod.
- Docs: `docs/producto.md` §8 (`metrics_daily` con los campos reales) y `docs/componentes.md`.

## Fuera de alcance

- La hoja "Configurar cupón": llega con `[admin] cupones`. Mientras tanto "Crear cupón gancho" lleva a Negocio › Cupones.
- Métricas por fuente de tráfico, por dispositivo o por usuario.
- Pestaña Demanda (`[admin] resumen-demanda`).
