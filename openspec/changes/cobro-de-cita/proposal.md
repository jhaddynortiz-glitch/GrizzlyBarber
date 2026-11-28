# Proposal: cobro-de-cita

> Tarjeta de Trello: [`[barbero] cobro-de-cita`](https://trello.com/c/8iXDu1aW) · Épica: Barbero · Figma `12-14370`, `14-14595`, `11-11686`

## Why

En la agenda, "Finalizar y cobrar" está deshabilitado: el barbero no puede cerrar la cita, el cliente no suma sellos y "Completadas" no tendría datos. Esta tarjeta cierra el ciclo de la cita.

## What Changes

- **Cloud Function `completeAppointment`** (solo el barbero asignado, por su claim `barberId`):
  - Cita `confirmed` cuya hora de inicio ya llegó (hora de Bolivia).
  - Método del saldo: **"QR / Banco"** o **"Pagar en caja"**.
  - Cita → `completed` con `balancePaymentMethod`, `balanceAmount` (precio − adelanto) y `completedAt`.
  - **Tarjeta de sellos** (producto §6.6, spec `fidelizacion`): +1 sello y +1 corte total al cliente; al llegar a 5, crea un servicio gratis en `rewards` (`status: 'available'`) y deja los sellos en 0. Idempotente (`loyaltyApplied` en la cita).
  - Suma 1 a `cutsCount` del barbero.
- **Cloud Function `markNoShow`:** cita `confirmed` cuya hora ya llegó → `no_show`, adelanto `forfeited`; no suma sellos.
- **Hoja "Cobro de turno"** (bottom sheet) desde "Finalizar y cobrar" en la agenda, según Figma:
  - Cliente, servicio, total, abono de reserva y **saldo por cobrar**.
  - Método de cobro (selección única) y **nota del cliente** si existe.
  - "Confirmar cobro" (deshabilitado sin método) y "El cliente no se presentó" (con confirmación).
  - Antes de la hora de inicio el botón de la tarjeta dice "Disponible desde las HH:MM".
  - Al confirmar, la cita pasa a **Finalizado** en vivo.
- **Reglas:** el cliente no puede escribir `loyalty` en su perfil; `rewards` solo lectura del dueño.

**Adaptaciones / supuestos:**
- "Preferencias del cliente" (ficha técnica: estilo habitual, laterales, barba, acabado) aún no existe; se mostrará cuando la tarjeta de perfil la cree. Ahora se muestra solo la nota.
- Vencimiento y cobertura del servicio gratis siguen ⏳ por definir (§6.6 F4–F5): el beneficio se crea sin vencimiento (`expiresAt: null`).

**Fuera de alcance:** usar el servicio gratis al reservar, walk-ins, "Ver ficha", valoración.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: "Cobro y cierre de la cita" precisa métodos, quién y cuándo puede cobrar, y la inasistencia.
- `fidelizacion`: "Acumulación de cortes" agrega el conteo total y el corte del barbero; la escritura del cliente queda bloqueada por reglas.

## Impact

- **Functions:** `functions/src/booking/complete.ts` (+ tests de reglas puras), exportadas en `index.ts`.
- **Reglas:** `users` (sin `loyalty` desde la app), `rewards`.
- **Código:** `src/components/agenda/ChargeSheet.tsx`, `AgendaAppointmentCard.tsx`, `BarberAgendaPage.tsx`, `src/services/agendaService.ts` (llamables), tests.
- **Despliegue (responsable):** `npm run deploy:backend`.
