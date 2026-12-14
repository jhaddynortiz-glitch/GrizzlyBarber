# Design: turno-confirmado

## Context

`pago-qr` dejó `/reservar/confirmado` como placeholder (limpia la reserva en curso) y navega allí con `?cita=<id>` y `replace`. La cita confirmada tiene `code`, `barberName`, `serviceName`, `date`, `startTime`, `durationMinutes`, `price` y `depositAmount`; el sillón está en `barbers/{id}.chairNumber`. `watchAppointment(id)` ya lee la propia cita en vivo (las reglas solo dejan leer las propias). Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** pase claro y fiel al Figma; datos de la barbería configurables sin desplegar código.

**Non-Goals:** calendario, compartir, Wallet, cancelar.

## Decisions

### D1. Datos de la barbería: `business_config/shop`
```ts
{ name: 'Grizzly Barber', address: 'Calle J. Gutiérrez Guerra, entre Av. Argentina y C. Francisco de Miranda', city: 'La Paz' }
```
- En `scripts/seed-data.json` (`shop`), validado y escrito por `npm run seed`. Lectura pública ya permitida por las reglas.
- `shopService.getShop()` con caché en memoria (un documento, cambia muy poco).
- "Ver mapa": `https://www.google.com/maps/search/?api=1&query=` + `encodeURIComponent(address + ', ' + city + ', Bolivia')`, `target="_blank" rel="noopener"`.
- Si el documento no existe, la sección de ubicación se oculta (el pase sigue siendo válido).

### D2. Pantalla
- `ConfirmedPage` lee `cita` de la query, escucha la cita (`watchAppointment`) y carga catálogo (sillón) y tienda en paralelo.
- Estados: cargando (esqueleto) → `confirmed` (pase) | otro estado / inexistente (aviso + "Mis Citas").
- `BookingPass` (presentación pura): encabezado con ícono de check y "¡Turno confirmado!"; código grande en `primary` con "Muestra este código al llegar"; filas con íconos (barbero · sillón, fecha larga "Martes 24 de noviembre", horario "16:00 – 16:45 · 45 min", ubicación); desglose en una caja (`Total del servicio`, `Adelanto pagado −Bs 10`, `Saldo en el salón Bs 40`); nota de la Tarjeta Grizzly; botones "Mis Citas" (`primary`) y "Volver al inicio" (`secondary`).
- Formatos reutilizados: `formatBs`, `formatTimeRange` del Inicio.
- La reserva en curso se limpia al montar (ya existe) y la navegación previa usa `replace`, así "atrás" no vuelve al pago.

## Risks / Trade-offs

- **Ciudad supuesta (La Paz)** → solo afecta al enlace del mapa; editable en el seed.
- **Pase sin la cita en vivo** (p. ej. sin red) → se muestra el aviso; la cita sigue en Mis Citas.

## Migration Plan

`npm run check`; el responsable ejecuta `npm run seed` para crear `business_config/shop`.

## Open Questions

Ninguna: ciudad La Paz aceptada por el responsable (2026-11-22).
