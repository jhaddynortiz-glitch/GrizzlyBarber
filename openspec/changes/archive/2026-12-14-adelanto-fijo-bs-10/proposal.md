# Proposal: adelanto-fijo-bs-10

Tarjeta Trello: **[pagos] adelanto-fijo-bs-10** (creada el 2026-12-14).

## Why

Las specs `reservas` y `pagos` y `docs/producto.md` (P1, §4.2, §5.2) dicen que el adelanto es el **20 %** del precio, pero desde `pago-qr-estatico-bnb` la app cobra un **monto fijo de Bs 10**. La contradicción quedó a la vista al archivar los 33 cambios (PR #3). El responsable confirmó el 2026-12-14 que la regla vigente es **Bs 10 fijo**.

## What Changes

- Spec `reservas`: el requisito "Adelanto del 20%" se renombra a **"Adelanto fijo"** y define el monto (fijo configurable, Bs 10 por defecto, nunca mayor que el precio). "Paso 4 — Pago del adelanto" muestra el adelanto fijo en vez de "reserva del 20%".
- Spec `pagos`: "Creación de la orden de pago en el servidor" calcula la orden con el adelanto fijo. El escenario de redondeo se mantiene, ahora sobre el adelanto fijo.
- Texto de propósito de la spec `reservas`: "adelanto del 20%" → "adelanto fijo".
- `docs/producto.md`: P1, §4.2 (paso 4) y §5.2 a adelanto fijo; decisión en el registro con fecha 2026-12-14.
- Comentario desactualizado de `depositFor` en `functions/src/booking/rules.ts` ("20% redondeado").

**Sin cambios de comportamiento:** el código ya calcula `min(depositAmount configurado || 10, precio)`.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `reservas`: "Adelanto del 20%" → "Adelanto fijo"; "Paso 4 — Pago del adelanto".
- `pagos`: "Creación de la orden de pago en el servidor".

## Impact

Solo documentación, specs y un comentario. Sin despliegue.

## Fuera de alcance

- Otras referencias desactualizadas a **Libélula** y a la confirmación "solo por notificación del proveedor", que hoy convive con la verificación del barbero del QR estático. Requiere su propia tarjeta.
- Cambiar el monto o hacerlo configurable desde la app.
