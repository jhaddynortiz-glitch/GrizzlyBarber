# Design: sin-libelula-qr-estatico

## Context

El código ya funciona con el QR estático (`providerFor('static_qr')`, `reportPayment`, `reviewPayment`). `PaymentProvider`, `MockPaymentProvider` y `paymentWebhook` siguen en el código pero producción no los usa.

## Decisions

- **D1 — Requisitos genéricos en vez de eliminarlos.** Como el código de pasarela se conserva, sus requisitos se reescriben como "si se usa una pasarela con notificaciones" en lugar de quitarse; así la spec sigue describiendo el código real. Además, OpenSpec no permite quitar escenarios en un MODIFIED.
- **D2 — El registro de decisiones es histórico.** Las filas del 2026-11-18 sobre Libélula no se editan; la nueva fila del 2026-12-14 las reemplaza.
- **D3 — Propósito de `pagos`.** El archivado no toca Purpose; se corrige a mano en la spec maestra dentro de este cambio.

## Risks / Trade-offs

- [Queda código sin uso] → se documenta como soporte para una pasarela futura o pruebas; quitarlo es otra tarjeta.
- [Devoluciones sin mecanismo] → los adelantos quedan en "Devolución en proceso" hasta que el responsable decida (§11).
