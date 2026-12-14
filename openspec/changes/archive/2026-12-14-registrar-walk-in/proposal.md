# Proposal: registrar-walk-in

> Tarjeta de Trello: [`[barbero] registrar-walk-in`](https://trello.com/c/kTxJSjpA) · Épica: Barbero · Sin diseño en Figma (producto §6.3 A4d)

## Why

Llegan clientes sin reserva. Si el barbero los atiende sin registrarlos, la app sigue ofreciendo ese bloque a otros clientes (choque de horarios) y el corte no suma a la Tarjeta Grizzly del cliente.

## What Changes

- **Botón "Registrar walk-in"** en los bloques **libres de hoy** de la agenda (pestaña Todos), incluido el bloque en curso; no en días futuros ni en bloques que ya terminaron.
- **Hoja "Registrar walk-in":** nombre, celular (+591) y servicio (de los que el barbero ofrece, con **su** precio y duración). Sin adelanto.
- **Cloud Function `registerWalkIn`** (solo el barbero, por su claim):
  - Valida hoy (hora de Bolivia), bloque del turno que no terminó, día no inactivo, servicio ofrecido y datos del cliente.
  - En una transacción crea la cita **`confirmed`** con `source: 'walk_in'`, `depositStatus: 'waived'`, adelanto 0 y copia de precio y duración, y el slot `walk_in`. Si el bloque ya está tomado (cita, pago en curso o bloqueado), lo **rechaza y avisa**.
  - Si el **celular coincide con un cliente registrado**, la cita se asocia a su cuenta: aparece en sus Mis Citas y, al cobrarla, **suma un sello** (producto §6.3 A4d). Si no, queda sin cuenta y no suma.
- **Agenda:** la tarjeta muestra **"Walk-in"** y "Sin adelanto"; el cobro funciona igual (saldo = precio completo).

**Fuera de alcance:** walk-ins en días futuros, cancelar un walk-in (se marca "No se presentó" si hace falta), enviar mensajes al cliente.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: "Registro de walk-in" precisa qué bloques, los datos, la asociación por celular y los bloques tomados.

## Impact

- **Functions:** `functions/src/booking/walkIn.ts` (+ tests de reglas puras), `index.ts`.
- **Código:** `src/components/agenda/WalkInSheet.tsx`, `BarberAgendaPage.tsx`, `AgendaAppointmentCard.tsx`, `src/services/agendaService.ts`, tests.
- **Firestore:** sin cambios de reglas (escribe el servidor). Búsqueda de `users` por `phone` (índice simple).
- **Despliegue (responsable):** `npm run deploy:backend`.
