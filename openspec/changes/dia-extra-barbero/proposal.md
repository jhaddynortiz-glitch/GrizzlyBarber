# Proposal: dia-extra-barbero

> Pedido del responsable (2026-11-30), al probar horario-por-dia: "debería poderse activar en caso que por ejemplo Marco tenga que trabajar reemplazando a Luis. Para casos especiales: por defecto desactivados pero con la opción de activarlos para alguna eventualidad."

## Why

Con el horario por día, un día de descanso queda cerrado y el barbero no puede atender esa fecha aunque haga falta, por ejemplo para reemplazar a un compañero.

## What Changes

- **Día extra:** en Mi Perfil, un día de descanso muestra el interruptor **"Trabajar este día"**, apagado por defecto.
  - Al activarlo, el barbero elige **Desde** y **Hasta** (horas en punto, por defecto 10:00–20:00) y toca **"Habilitar día"**.
  - Solo esa fecha queda habilitada; su horario semanal no cambia.
  - Se puede habilitar hoy o los 4 días siguientes, igual que las reservas.
- **Desactivarlo:** si ese día tiene citas confirmadas, se avisa que no se cancelan y hay que atenderlas.
- **Toda la app lo respeta:** paso 3, agenda, walk-in, Mi Perfil, tarjetas ("Hoy 10:00 – 18:00") y las Functions `createBooking` y `registerWalkIn`.
- **Los días que ya trabaja** siguen con "Inactivo todo el día", como antes.

**Fuera de alcance:** cambiar el horario de un día que ya trabaja, habilitar fechas más allá de 5 días.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Día extra en un día de descanso".

## Impact

- **Functions:** `hoursOnDate` y `blockStartsOn` en `rules.ts`; `validateBooking` y `walkIn` por fecha; nueva callable `setExtraDay` (`barber/extraDays.ts`).
- **Frontend:** `hoursOnDate` / `blockStartsOn` en `schedule.ts`; `dayAvailability`, `agendaDay`, `profileDay` (`restDay`, `extra`); `ExtraDayPanel` en Mi Perfil; `setExtraDay` en `barberProfileService`.
- **Datos:** campo `extraDays` en `barbers/{id}`, escrito solo por la Function.
- **Deploy:** `deploy:backend` y `deploy:hosting`.
