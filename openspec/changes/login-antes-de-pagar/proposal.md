# Proposal: login-antes-de-pagar

Tarjeta Trello: **[auth] login-antes-de-pagar** (https://trello.com/c/oYnjm5Ex).

## Why

Hoy un visitante que toca **Reservar** en el Inicio va directo al login, antes de ver servicios, barberos u horarios. Ese corte temprano espanta reservas. Queremos que pueda armar la reserva (pasos 1, 2 y 3) sin cuenta, y pedirle iniciar sesión recién al pasar al pago (paso 4), cuando ya decidió.

El responsable aprobó el 2026-12-22 reemplazar la decisión del 2026-11-22 ("Reservar requiere iniciar sesión").

## What Changes

- **Rutas:** `/reservar`, `/reservar/servicio`, `/reservar/barbero` y `/reservar/horario` pasan al área **visitante** (`guest`), como el Inicio: entran visitantes y clientes, y un barbero va a su inicio. No exigen perfil completo.
- **Siguen protegidas:** `/reservar/pago`, `/reservar/confirmado`, `/citas` y `/perfil` siguen exigiendo sesión de cliente y perfil completo.
  - Al pulsar "Continuar" en el paso 3 sin sesión, el guard lleva a `/login?redirect=%2Freservar%2Fpago`.
  - Desde ahí, registro con email, Google o completar perfil vuelven a `/reservar/pago`. El `redirect` ya se propaga en esos tres caminos.
- **La selección se conserva:** servicio, barbero, fecha, hora y cupón se guardan en el store de reserva, que persiste en `sessionStorage` en la misma pestaña. Se agregan tests que lo cubren.
- **Aviso en el login:** cuando el destino es `/reservar/pago`, el login y el registro muestran "Inicia sesión para confirmar tu reserva. Guardamos tu horario elegido." No reserva el horario: la retención de 10 min sigue empezando en el paso 4.
- **Cupón sin sesión:** `checkCoupon` acepta visitantes.
  - Valida el cupón (existe, activo, vigencia, servicio) sin el límite por cliente.
  - El límite por cliente se sigue aplicando al crear la cita (`createBooking` → `resolveCoupon`), ya con sesión.
  - Un barbero sigue sin poder usarlo.
- **Navegación:** para el visitante, "Reservar" de la barra inferior abre el paso 1; "Mis Citas" y "Perfil" siguen llevando al login.
- **Documentación:** `docs/producto.md` actualiza el rol Visitante, el flujo 5.2 y el registro de decisiones.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `auth`: "Redirección y rutas por rol" (el visitante recorre los pasos 1–3) y "Retorno tras iniciar sesión" (vuelve al pago).
- `reservas`: "Flujo de 4 pasos" (pasos 1–3 sin sesión y login antes del pago, conservando la selección) y "Flujo guiado de cupones desde el Paso 1" (el visitante puede aplicar un cupón).

## Impact

- **Frontend:**
  - `src/app/router.tsx`: un grupo nuevo `guest` para los pasos 1–3.
  - `src/app/redirect.ts`: `areaOfPath` distingue los pasos públicos.
  - `LoginPage` / `RegisterPage`: el aviso.
  - Tests de `redirect`, `guards` y router, y de las páginas de los pasos sin sesión.
- **Functions:**
  - `checkCoupon` (`index.ts`) con cliente opcional.
  - `checkCouponForClient` acepta `uid` nulo.
  - Tests.
- **Sin cambios** en reglas de Firestore (servicios, barberos, slots y `business_config` ya son de lectura pública), en el modelo de datos ni en Figma: las pantallas son las mismas, solo cambia cuándo se pide la sesión.
- **Embudo** (`trackFunnelEvent`): ya acepta visitantes (lo usa el Inicio). Los pasos sin sesión empiezan a contarse antes del login.
