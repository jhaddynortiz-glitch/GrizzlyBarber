# Design: pago-qr

## Context

- Pasos 1–3 listos: `useBooking` (servicio, barbero, día, hora) en `sessionStorage`; `slots/{barberId}_{fecha}_{HHmm}` de lectura pública con `status` y `heldUntil`.
- Plan Blaze activo en `prueba-435d6`. No hay paquete `functions/` todavía; `src/config/functions.ts` ya exporta `functions` (región `VITE_FIREBASE_FUNCTIONS_REGION`, por defecto `us-central1`).
- Reglas actuales de `appointments` permiten al cliente crear/editar sus citas y comparan `barberId` con un uid (falla conocida).
- Libélula sin cuenta: proveedor simulado (decisión del responsable, 2026-11-22).
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** cita, retención y monto 100% en el servidor; no solapamiento garantizado; proveedor intercambiable; flujo completo probable de punta a punta con el simulador.

**Non-Goals:** Libélula real, devoluciones, pase de turno, servicio gratis, agenda del barbero.

## Decisions

### D1. Paquete `functions/`
- TypeScript, Node 22, `firebase-functions` v2 + `firebase-admin`, región `us-central1` (la misma que usa el frontend).
- Compilado con `tsc` a `lib/`; tests con Vitest de la lógica pura (validación, montos, códigos, slot tomado, resultado de la confirmación) y del proveedor. Las operaciones de Firestore son adaptadores finos sobre esa lógica y se verifican en el despliegue de prueba (sin emuladores, decisión del responsable).
- `firebase.json`: bloque `functions` con `predeploy` (lint + build + test).
- Script raíz `npm run deploy:backend` = `firebase deploy --only firestore,functions`.

### D2. Reglas de negocio en el servidor (`functions/src/booking/rules.ts`, puras)
- **Hora de Bolivia fija (UTC−4, sin horario de verano)**: `laPazNow()` y `toLaPaz(date, time)` sin depender de la zona del servidor.
- `validateRequest({service, barber, offering, date, startTime}, now)`: servicio y barbero activos, oferta activa, fecha en hoy + 4, día laborable/no bloqueado, `startTime` en los bloques del turno y posterior a `now`.
- `depositFor(price) = round2(price * 0.20)`. `DEPOSIT_RATE` y `HOLD_MINUTES = 5` como constantes (pasarán a `business_config` cuando exista).
- `bookingCode()` → `#GB-` + 5 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sin 0/O/1/I).
- Se duplica a propósito una parte mínima del cálculo del frontend (turnos, ventana): el servidor es la autoridad y el frontend solo muestra. Tests en ambos lados con los mismos casos.

### D3. `createBooking` (onCall, requiere sesión y rol cliente)
Entrada: `{ serviceId, barberId, date, startTime }` (cualquier monto recibido se ignora).
1. Lee servicio, barbero y `users/{uid}` (nombre y celular para la cita); valida con D2 → `invalid-argument` con mensaje en español.
2. **Transacción**:
   - Busca citas `awaiting_payment` del cliente (índice `clientId, status`) → las marca `expired` y borra su slot si sigue siendo suyo.
   - Lee `slots/{id}`: si existe y está tomado (`booked`, `walk_in` o `held` vigente) y no es del mismo cliente → `already-exists` ("slot-taken").
   - Crea `appointments/{nuevo}` (`awaiting_payment`, copia de `price`/`durationMinutes`, `depositAmount`, `depositStatus: 'pending'`, `paymentDeadline = now + 5 min`, `source: 'app'`) y `slots/{id}` (`held`, `heldUntil = paymentDeadline`, `appointmentId`).
3. Fuera de la transacción: `provider.createOrder({ appointmentId, amount, expiresAt, description })` → `{ orderId, qrPayload }`; guarda `payments/{orderId}` (estado `pending`) y en la cita `payment: { orderId, qrPayload, amount, deadline }` (datos no secretos que el cliente necesita para retomar).
   - Si el proveedor falla: la cita pasa a `expired`, se borra el slot y se responde `unavailable`.
4. Devuelve `{ appointmentId, amount, qrPayload, deadline }`.

### D4. `PaymentProvider`
```ts
interface PaymentProvider {
  createOrder(input): Promise<{ orderId: string; qrPayload: string }>;
  getStatus(orderId): Promise<'pending' | 'paid' | 'expired'>;
  refund(orderId): Promise<void>;          // simulado: no-op registrado
  parseNotification(req): string | null;   // orderId de la notificación, o null
}
```
- `MockPaymentProvider`: guarda el estado en `payments/{orderId}.mockStatus` (Firestore, para que sobreviva entre instancias); `qrPayload = "GRIZZLY-MOCK|{orderId}|{amount} BOB"`.
- Selección por el parámetro `PAYMENT_PROVIDER` (`functions/.env.<proyecto>`); sin valor o `libelula` sin credenciales → error al arrancar. `prueba-435d6` usa `mock`.

### D5. Confirmación idempotente (`confirmPayment(orderId)`, usada por el webhook y el simulador)
- Consulta `provider.getStatus(orderId)`; si no es `paid` → no hace nada (notificación falsa).
- Transacción sobre `payments/{orderId}` + cita + slot:
  - Pago ya `paid`/`late` → no-op (duplicada).
  - Cita `awaiting_payment` y `now <= paymentDeadline` → pago `paid`; cita `confirmed`, `depositStatus: 'paid'`, `code`, `confirmedAt`; slot `booked`, `heldUntil: null`.
  - Cita `expired` (o vencida) → pago `late` (devolución manual, tarjeta de devoluciones).
- `paymentWebhook` (onRequest): `parseNotification` → `confirmPayment`; responde 200 siempre que el cuerpo sea válido (para que el proveedor no reintente sin fin) y 400 si no lo es.

### D6. Vencimiento
- `expireHolds` (`onSchedule('every 1 minutes')`): `appointments where status == 'awaiting_payment' and paymentDeadline < now` (índice `status, paymentDeadline`) → `expired`, pago `expired`, borra el slot si sigue apuntando a esa cita.
- Aunque la Function tarde, el paso 3 ya trata como libre una retención vencida (`heldUntil`), y `confirmPayment` rechaza pagos fuera de plazo.
- `simulateExpiry(appointmentId)`: mueve `paymentDeadline` al pasado y aplica la misma expiración (solo dueño de la cita y proveedor simulado).

### D7. Reglas de Firestore
```
appointments: read si clientId == uid; create/update/delete: false (solo Admin SDK)
payments:     read/write: false
slots:        read: true; write: false (sin cambios)
```
Se quitan las referencias a `admin` y a `barberId == uid` de `appointments`; la lectura del barbero la define `[barbero] agenda`.

### D8. Frontend
- `bookingService.ts`: `createBooking(selection)` (httpsCallable), `watchAppointment(id, cb)` (onSnapshot de la propia cita), `simulatePayment(id)`, `simulateExpiry(id)`. Errores → `'slot-taken' | 'invalid' | 'unavailable'`.
- Store: `appointmentId` (persistido); `selectService`/`selectBarber`/`selectSlot` lo limpian; `completeBooking()` resetea todo tras confirmar.
- `PaymentStepPage` (máquina de estados):
  `creating → awaiting (QR + temporizador) → verifying ("Detectando transferencia") → confirmed (navega) | expired | error`.
  - Al montar: con `appointmentId` guardado y la cita `awaiting_payment` del mismo bloque → la retoma; si no, llama `createBooking` **una sola vez** (guardado contra el doble montaje de StrictMode con `useRef`).
  - `Countdown` desde `payment.deadline` (reloj de 1 s); al llegar a 0 muestra "Se acabó el tiempo" aunque la Function aún no haya expirado la cita.
  - QR con la librería `qrcode` (SVG en pantalla; "Descargar código QR" genera PNG `grizzly-qr-{code}.png`).
  - Panel de simulación visible solo si `import.meta.env.VITE_PAYMENT_PROVIDER === 'mock'`.
- Paso 3: `weekAvailability` recibe `ownAppointmentId` y no cuenta como ocupado el slot `held` de esa cita.
- `/reservar/confirmado`: placeholder de `[cliente] turno-confirmado` que recibe `appointmentId` en la URL.

## Risks / Trade-offs

- **Arranque en frío de Functions** (1–3 s) al crear la cita → estado "Reservando tu horario…" con esqueleto.
- **Proveedor simulado en `prueba-435d6`** → nadie paga de verdad; las acciones de simulación solo existen con `PAYMENT_PROVIDER=mock` y validan dueño. En producción se usará `libelula`.
- **Lógica duplicada** de turnos/ventana entre frontend y Functions → mismos casos de prueba en ambos; si se desalinean, manda el servidor.
- **Costo** de `expireHolds` cada minuto (~43 mil invocaciones/mes) → dentro de la capa gratuita de Blaze.

## Migration Plan

1. Implementar y pasar `npm run check` (incluye `functions`).
2. El responsable crea `functions/.env.prueba-435d6` (ya incluido con `PAYMENT_PROVIDER=mock`), agrega `VITE_PAYMENT_PROVIDER=mock` a su `.env` y ejecuta `npm run deploy:backend`.
3. Prueba de punta a punta: reservar → QR → "Simular pago recibido" → placeholder confirmado; y vencimiento con "Simular vencimiento".
4. Rollback: `firebase functions:delete` y reglas anteriores (git).

## Open Questions

Ninguna bloqueante. Quedan para otras tarjetas: preguntas a Libélula (QR embebible, vencimiento de 5 min, devoluciones, comisión, factura) y el máximo de citas activas por cliente (A5).
