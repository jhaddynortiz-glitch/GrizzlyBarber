# Design: cobro-de-cita

## Context

Functions con reglas puras + adaptadores (`pago-qr`, `cancelar-cita`); claim `barberId` (agenda); `BottomSheet`; agenda en vivo con tarjetas por estado. Producto §5.4 y §6.6; spec `fidelizacion` ya define la creación del beneficio al 5º sello. Figma bloqueado por la API (se usa el texto de la tarjeta y producto §3). Motivación y alcance: ver `proposal.md`.

## Decisions

### D1. Reglas puras (`functions/src/booking/complete.ts`)
- `BALANCE_METHODS = ['qr', 'caja']` (etiquetas "QR / Banco", "Pagar en caja").
- `canClose(start, now)`: `now >= start`.
- `nextLoyalty(current, cutsRequired = 5)` → `{ stamps, totalCompletedCuts, rewardEarned }`: suma 1; si llega a `cutsRequired` → `stamps: 0`, `rewardEarned: true`. Lee `business_config/loyalty.cutsRequired` si existe.

### D2. `completeAppointment({ appointmentId, method })`
Requiere `role == 'barber'` y `token.barberId == cita.barberId`. Transacción: cita (`confirmed`, `canClose`), `users/{clientId}` (si existe), `barbers/{barberId}`, `business_config/loyalty`.
Escribe: cita `completed`, `balancePaymentMethod`, `balanceAmount = max(0, price − depositAmount)`, `completedAt`, `loyaltyApplied: true`; perfil `loyalty` con `nextLoyalty`; si `rewardEarned` → `rewards/{nuevo}` `{ userId, status: 'available', createdAt, expiresAt: null, sourceAppointmentId }`; barbero `cutsCount + 1`.
Si `loyaltyApplied` ya es `true` o la cita no está `confirmed` → `failed-precondition` (no se suma dos veces). Devuelve `{ stamps, rewardEarned }`.

### D3. `markNoShow({ appointmentId })`
Mismo control de barbero y hora. Cita `no_show`, `depositStatus: 'forfeited'`; pago `forfeited`.

### D4. Reglas de Firestore
- `users`: create y update no pueden incluir/cambiar `loyalty` (además de `role` y `createdAt`).
- `rewards/{id}`: `read: resource.data.userId == uid`; `write: false`.

### D5. Hoja "Cobro de turno" (`ChargeSheet`)
`BottomSheet` con: cliente y servicio; desglose (Total, "Abono de reserva − Bs 10", **"Saldo por cobrar Bs 40"**); radios "QR / Banco" y "Pagar en caja"; nota del cliente; "Confirmar cobro" (`primary`, deshabilitado sin método); "El cliente no se presentó" (`secondary`) → segundo paso "¿Confirmas que no se presentó? Pierde su adelanto" con "Sí, no se presentó" / "Volver". Errores del servidor en `role="alert"`. Al terminar se cierra y la agenda se actualiza sola; aviso "Cita finalizada · el cliente suma un corte" (o "· ¡ganó un servicio gratis!").

### D6. Tarjeta de la agenda
"Finalizar y cobrar" habilitado desde la hora de inicio; antes, deshabilitado con "Disponible desde las HH:MM". En Finalizado se muestra "Saldo cobrado por QR / Banco | en caja".

## Risks / Trade-offs

- **Cliente sin perfil** (no debería pasar) → se completa la cita sin sumar sellos y se registra en el log.
- **Beneficio sin vencimiento ni cobertura** hasta que el responsable los defina (§6.6 F4–F5).

## Migration Plan

`npm run check`; el responsable ejecuta `npm run deploy:backend`.

## Open Questions

Ninguna para esta tarjeta (F4–F5 siguen abiertas en producto §6.6).
