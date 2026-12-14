# Proposal: sin-libelula-qr-estatico

Tarjeta Trello: **[pagos] sin-libelula-qr-estatico** (creada el 2026-12-14).

## Why

El responsable decidió el 2026-12-14 que **no se usará Libélula**. El pago vigente ya es el QR estático del BNB con verificación del barbero (`PAYMENT_PROVIDER=static_qr` en pruebas y producción), pero `docs/producto.md`, las specs `pagos` y `reservas`, `AGENTS.md`, `README.md` y `.env.example` siguen describiendo Libélula y una confirmación "solo por notificación del proveedor".

## What Changes

- `docs/producto.md`: sin Libélula como pasarela en §1, §2, §4.2, §5.2, §5.3, P2, P2b, P4, §7 y §8; decisión en el registro (las decisiones antiguas del registro no se reescriben). La pregunta abierta de Libélula (§11.1) se reemplaza por **cómo se devuelve el adelanto** al cancelar con más de 2 h (el responsable lo decide después).
- Spec `pagos`: propósito y requisitos sin Libélula. "Confirmación por notificación del proveedor" aplica solo si en el futuro se usa una pasarela con notificaciones; con el QR estático manda la verificación del barbero. "Devoluciones": el mecanismo queda pendiente de decisión. "Proveedor simulado": solo para pruebas.
- Spec `reservas`: "Adelanto fijo" deja de exigir que la confirmación venga solo del proveedor; la acción del cliente nunca confirma.
- `AGENTS.md` (tabla de stack), `README.md` (config de Functions) y `.env.example`: sin Libélula.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `pagos`: abstracción del proveedor, confirmación por notificación, devoluciones, proveedor simulado (y propósito).
- `reservas`: adelanto fijo.

## Impact

Solo documentación y specs. **Sin cambios de código ni despliegue.**

## Fuera de alcance

- Quitar `PaymentProvider`, el proveedor simulado, `paymentWebhook` o el panel "Simular pago" (decisión del responsable: solo documentar).
- Definir cómo se devuelve el adelanto (queda como pregunta abierta).
