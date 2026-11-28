# Proposal: turno-confirmado

> Tarjeta de Trello: [`[cliente] turno-confirmado`](https://trello.com/c/e816of8g) · Épica: Cliente · Figma `269-9447`

## Why

Al confirmarse el pago, el cliente llega a `/reservar/confirmado`, que hoy es un placeholder. Necesita un **pase de turno** con todo lo necesario para presentarse: código, barbero, fecha y hora, dónde queda la barbería, su sillón y cuánto le falta pagar.

## What Changes

- **Pase de turno** en `/reservar/confirmado?cita=<id>` según Figma:
  - "¡Turno confirmado!" con el código `#GB-XXXXX` destacado.
  - Barbero y **sillón**, fecha, horario (inicio – fin) y duración.
  - **Ubicación** de la barbería con "Ver mapa" (abre Google Maps).
  - Desglose: costo del servicio, adelanto pagado y **saldo a pagar en el salón**.
  - "Esta cita suma 1 corte a tu Tarjeta Grizzly" (producto §6.6).
  - Botones "Mis Citas" y "Volver al inicio".
- Lee la cita **del propio cliente** en vivo; si no existe, no es suya o aún no está confirmada, muestra un aviso con "Mis Citas".
- Al llegar se limpia la reserva en curso; "atrás" no vuelve al pago.
- **Datos de la barbería configurables** en `business_config/shop` (nombre, dirección, ciudad), cargados con `npm run seed` desde `scripts/seed-data.json`. Dirección indicada por el responsable (2026-11-22): **Calle J. Gutiérrez Guerra, entre Av. Argentina y C. Francisco de Miranda**.

**Supuesto a confirmar:** la ciudad es **La Paz** (por las calles indicadas); se usa solo para el enlace del mapa y se cambia en `seed-data.json`.

**Fuera de alcance:** agregar al calendario, compartir el pase, Apple/Google Wallet (§2), cancelar la cita (`[cliente] cancelar-cita`).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `reservas`: se agrega el requisito del pase de turno.

## Impact

- **Código:** `src/pages/booking/ConfirmedPage.tsx` (+ test), `src/components/booking/BookingPass.tsx`, `src/services/shopService.ts` (+ test), `src/types/index.ts` (`ShopInfo`).
- **Datos:** `scripts/seed-data.json` (`shop`), `scripts/seed.mjs` y `scripts/lib/seed-validation.mjs`; el responsable vuelve a ejecutar `npm run seed`.
- **Firestore:** sin cambios de reglas (`business_config` ya es de lectura pública).
