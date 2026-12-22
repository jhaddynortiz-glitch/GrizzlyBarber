# Proposal: flujo-qr-manual-y-automatico

Tarjeta Trello: **[pagos] flujo-qr-manual-y-automatico** (https://trello.com/c/csiOFus2). Figma: Negocio › Ajustes `46-7646`.

## Why

Hoy toda reserva se paga con el QR estático del BNB y el barbero verifica cada pago a mano. El responsable decidió (P2c, 2026-12-21) que el admin pueda elegir entre ese flujo **Manual · Comprobante** y uno **Automático · API Banco**, donde el banco avisa el pago y la cita se confirma sola. Este cambio prepara la app para los dos modos; el banco real (Banco Económico) llega después con `[pagos] integracion-api-banco-economico-qr`.

## What Changes

- Nuevo campo `business_config/shop.qrVerificationMode: 'manual' | 'auto'` (sin el campo = `manual`). Se edita en **Negocio › Ajustes › Pagos QR y reservas** con el selector **Flujo de verificación QR** del Figma, a través de `updateBusinessConfig` (Zod + `adminLog`).
- El servidor elige el proveedor **al crear cada reserva** según el modo vigente y lo guarda en la cita y en `payments`. Las citas ya creadas terminan con el proveedor con el que nacieron.
  - **Manual:** el QR estático del BNB de hoy, sin cambios (comprobante, "Ya pagué", "Por verificar", el barbero o el admin aprueba).
  - **Automático:** el proveedor automático configurado en el servidor (variable `AUTO_PAYMENT_PROVIDER`). Mientras no exista el del banco, solo hay `mock` en el proyecto de prueba. Si el proyecto no tiene proveedor automático, `updateBusinessConfig` rechaza el modo automático ("El cobro automático todavía no está disponible.").
- El webhook y la simulación usan el proveedor guardado en cada pago, no una variable global.
- **Paso 4 en modo automático:** QR dinámico de la cita y directamente "Detectando transferencia…" (sin comprobante, sin "Ya pagué"). Las acciones de simulación se muestran solo si la cita se cobra con el proveedor simulado.
- **Pago tardío** (llega con la cita ya `expired`): el pago queda `late` y la cita con `depositStatus: 'refund_pending'`, sin confirmar el turno. Aparece en **Reservas › Incidencias** del panel, donde el admin marca la devolución como hecha, y el cliente ve "Devolución en proceso" en Canceladas.
- `docs/producto.md`: P2c pasa a ✅ (mecanismo listo; el banco real sigue en su tarjeta).

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `pagos`: "Abstracción del proveedor de pago" (proveedor por cita y modo), "Confirmación por notificación del proveedor" (pago tardío como devolución pendiente) y nuevo requisito "Modo de verificación del pago QR".
- `admin`: "Configuración del negocio en Ajustes" (selector del modo) y "Reservas del panel" (pagos tardíos en Incidencias).
- `reservas`: "Paso 4 — Pago del adelanto" (pantalla según el modo de la cita).

## Impact

- **Functions:** `payments/provider.ts` (`providersFor`, proveedor por nombre), `booking/store.ts` (`createBooking` lee el modo, `confirmPayment` en pago tardío), `admin/businessConfig.ts` (campo y validación), `admin/bookings.ts` (citas vencidas con devolución), `index.ts` (`paymentWebhook`, `simulatePayment`, `simulateExpiry`).
- **Frontend:** `BusinessSettingsTab`, `adminConfigService`, `PaymentStepPage`, `bookingService` (`PAYMENT_SIMULATION` pasa a depender de la cita), `cancelledLabels`, tipos.
- **Entornos:** `functions/.env.prueba-435d6` suma `AUTO_PAYMENT_PROVIDER=mock`; prod no lo define (el modo automático no se puede activar en prod hasta la integración del banco). `VITE_PAYMENT_PROVIDER` deja de usarse.
- **Datos:** ninguno que cargar; sin el campo, el modo es Manual.
