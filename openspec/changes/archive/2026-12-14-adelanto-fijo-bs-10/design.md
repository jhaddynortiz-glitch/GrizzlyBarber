# Design: adelanto-fijo-bs-10

## Context

El cálculo ya está en el servidor: `depositFor(price, business_config/shop.depositAmount)` en `functions/src/booking/rules.ts` devuelve `min(monto configurado válido || 10, precio)` redondeado a 2 decimales, y `createBooking` lo guarda en `appointments.depositAmount` y en la orden. El frontend solo muestra `depositAmount`.

## Goals / Non-Goals

**Goals:** que specs y `docs/producto.md` describan esa regla.

**Non-Goals:** cambios de código o de datos; corregir las referencias a Libélula (ver propuesta).

## Decisions

- **D1 — Renombrar en vez de quitar y agregar.** "Adelanto del 20%" se renombra a "Adelanto fijo" y se modifica, para conservar su historia y escenarios en `reservas`.
- **D2 — Conservar el escenario de redondeo.** OpenSpec no permite quitar escenarios en un MODIFIED, y el código sí redondea a 2 decimales: el escenario se reescribe sobre el adelanto fijo.
- **D3 — Propósito de `reservas`.** El archivado no toca la sección Purpose; se corrige a mano en la spec maestra dentro de este cambio.

## Risks / Trade-offs

- [Quedan otras reglas desactualizadas (Libélula, confirmación solo por proveedor)] → fuera de alcance; se anota en la propuesta para una tarjeta aparte.
