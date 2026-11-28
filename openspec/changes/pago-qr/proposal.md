# Proposal: pago-qr

> Tarjeta de Trello: [`[cliente] pago-qr`](https://trello.com/c/SUOfneMI) · Épica: Cliente · Figma `269-8773` (paso 4) y `269-9288` (detectando transferencia)

## Why

Es el paso 4 y cierra el flujo de reserva: aquí se crea la cita, se retiene el horario y se cobra el adelanto. La spec `pagos` exige que el monto se calcule y la confirmación llegue **en el servidor**; el proyecto ya tiene el plan Blaze. Libélula aún no tiene cuenta (trámite en curso), así que se decidió con el responsable (2026-11-22) **simular el pago por QR** con un proveedor simulado detrás de `PaymentProvider`.

## What Changes

- **Cloud Functions (nuevo paquete `functions/`, TypeScript):**
  - `createBooking` (llamable, cliente con sesión): valida servicio, barbero, ventana de 5 días y bloque del turno **con la hora del servidor (Bolivia)**; en una transacción crea la cita `awaiting_payment` (copia de precio y duración, adelanto del 20% calculado en el servidor, vence en 5 min) y el slot `held`; si el bloque ya está tomado responde "horario ocupado". Libera retenciones anteriores del mismo cliente. Crea la orden en el proveedor y devuelve solo QR, monto y fecha límite.
  - `paymentWebhook` (HTTP): recibe la notificación del proveedor, la **verifica consultando al proveedor** y confirma de forma idempotente: cita `confirmed` con código `#GB-XXXXX`, `depositStatus: 'paid'`, slot `booked`. Si la cita ya venció: pago `late` sin confirmar.
  - `expireHolds` (programada, cada minuto): citas `awaiting_payment` vencidas → `expired`, se libera el slot.
  - `simulatePayment` / `simulateExpiry` (llamables, **solo con el proveedor simulado**): producen el mismo efecto que la notificación real y el vencimiento.
  - `PaymentProvider` con `MockPaymentProvider` (orden, estado, devolución). `LibelulaPaymentProvider` queda para `[pagos] integracion-libelula`.
- **Reglas de Firestore:** el cliente **ya no puede crear ni modificar citas** (solo el servidor); lee solo las suyas. `payments` sin acceso desde la app. `slots` sigue de solo lectura.
- **Paso 4 "Pago del adelanto"** según Figma:
  - Resumen (servicio, barbero, fecha y hora, costo total, reserva 20%), QR, "Descargar código QR", **temporizador 05:00** y "Ya realicé la transferencia".
  - "Ya realicé la transferencia" → "Detectando transferencia…" con el monto real; la cita se confirma solo cuando llega la confirmación del servidor (en vivo).
  - Confirmada → `/reservar/confirmado` (placeholder de `[cliente] turno-confirmado`) y se limpia la reserva en curso.
  - Vencida → "Se acabó el tiempo" con "Elegir otro horario" (paso 3).
  - Horario ocupado al crear → vuelve al paso 3 con aviso.
  - Recargar la página retoma la misma cita y su temporizador (no crea otra).
  - Panel "Simular pago recibido / Simular vencimiento" solo con el proveedor simulado.
- **Paso 3:** el horario retenido por el propio cliente se muestra libre (para poder volver y cambiarlo).

**Adaptaciones respecto al Figma:** se agrega el temporizador de 5 min (§4, pantalla 269-8773) y "Detectando transferencia" muestra el monto real (§9.3). El QR es simulado.

**Fuera de alcance:** pase de turno (`[cliente] turno-confirmado`), Libélula real (`[pagos] integracion-libelula`), devoluciones, servicio gratis (sin `rewards`), máximo de citas activas por cliente (§6.3 A5 ❓), lectura de citas por el barbero (`[barbero] agenda`).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `pagos`: se precisan la creación de la cita con la orden, la verificación de la notificación consultando al proveedor y las acciones del proveedor simulado.
- `reservas`: se agrega el requisito del paso 4 (pantalla, temporizador, reanudación) y se precisa que la cita y la retención las crea el servidor.

## Impact

- **Código:** `functions/` (nuevo), `src/services/bookingService.ts`, `src/pages/booking/PaymentStepPage.tsx`, `src/components/booking/{BookingSummary,QrPanel,Countdown}.tsx`, `src/store/booking.ts` (`appointmentId`), `src/config/functions.ts`, rutas; dependencia `qrcode` en el frontend.
- **Firestore:** reglas de `appointments` y `payments`; índices `appointments (status, paymentDeadline)` y `(clientId, status)`.
- **Despliegue (lo ejecuta el responsable):** `npm run deploy:backend` (= reglas + índices + Functions).
- **Entorno:** `functions/.env.prueba-435d6` con `PAYMENT_PROVIDER=mock`; `VITE_PAYMENT_PROVIDER=mock` en `.env` para mostrar el panel de simulación.
