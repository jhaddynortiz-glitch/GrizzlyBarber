# Proposal: agenda-barbero

> Tarjeta de Trello: [`[barbero] agenda`](https://trello.com/c/fMGaRdEX) · Épica: Barbero · Figma `577-6736`, `577-7141`, `577-7546`, `577-8353`

## Why

El barbero entra a `/barbero/agenda` y ve un placeholder: no sabe a quién atiende, a qué hora ni qué abonó. Ya hay citas reales (reserva, pago simulado y cancelación), así que la agenda puede mostrarlas en vivo.

## What Changes

- **Acceso del barbero a sus citas:** el script `set-barber` agrega al usuario el claim `barberId` (además de `role: 'barber'`), y las reglas permiten leer una cita si `request.auth.token.barberId == resource.data.barberId`. Ningún barbero lee citas de otro. *(El responsable vuelve a ejecutar `set-barber` y cierra/abre sesión.)*
- **"1ª vez":** `createBooking` marca `firstVisit: true` si el cliente no tiene citas completadas (se calcula en el servidor; el barbero no puede leer el historial del cliente).
- **Agenda del día** según Figma, en vivo:
  - Selector de día: hoy y los 4 siguientes, con la cantidad de citas y bloques libres; días no laborables marcados.
  - Pestañas con contador (decisión del responsable, 2026-11-22, siguiendo el Figma): **Todos · Pendientes · Finalizado · Cancelados**.
    - *Todos:* la jornada en bloques de 1 h del turno, cada uno con su cita o "Libre".
    - *Pendientes:* `confirmed`. *Finalizado:* `completed`. *Cancelados:* `cancelled` y `no_show`.
  - Tarjeta por estado:
    - **Pendiente:** hora, cliente, celular, servicio, duración, abono pagado, saldo, "1ª vez" y **"Finalizar y cobrar"** (deshabilitado hasta `[barbero] cobro-de-cita`).
    - **Finalizado:** método de pago del saldo y **"Ver ficha"** (deshabilitado hasta la ficha técnica del perfil del cliente).
    - **Cancelado:** motivo y anticipación, o "No se presentó".
  - Las citas `awaiting_payment` aparecen como bloque **"Reservando…"** (retenido 5 min); las `expired` no se muestran.
- **Walk-ins:** fuera de esta tarjeta (decisión del responsable); se crea `[barbero] registrar-walk-in` en Trello.

**Ajuste de spec:** los filtros "Todos · En atención · Próximo" se reemplazan por los del Figma.

**Fuera de alcance:** cobrar/finalizar, no-show, ficha técnica, walk-in, bloqueos de fecha y nota del cliente (no existe aún el campo; se muestra si llega a existir `clientNote`).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: "Agenda del día" con selector de 5 días, pestañas del Figma, tarjetas por estado y acceso por claim `barberId`.

## Impact

- **Scripts:** `scripts/set-barber.mjs` (claim `barberId`) + test.
- **Reglas:** lectura de `appointments` por el barbero asignado.
- **Functions:** `createBooking` agrega `firstVisit`.
- **Código:** `src/pages/BarberAgendaPage.tsx` (+ test), `src/components/agenda/*`, `src/services/agendaService.ts` (+ tests), `src/store/session.ts` (`barberId` del claim).
- **Despliegue (responsable):** `npm run deploy:backend`, `npm run set-barber -- <correo> <barberId>`, cerrar y abrir sesión.
