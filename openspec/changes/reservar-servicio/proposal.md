# Proposal: reservar-servicio

> Tarjeta de Trello: [`[cliente] reservar-servicio`](https://trello.com/c/0x03bKko) · Épica: Cliente · Figma `269-1059`

## Why

Es el primer paso de la reserva y hoy `/reservar` es un placeholder. Además, el Inicio ya envía al cliente a `/reservar?servicio=…` y `/reservar?barbero=…`, y esas elecciones se pierden. Este paso también crea la base que usarán los pasos 2 a 4: las rutas del flujo y el estado de la reserva en curso.

## What Changes

- **Rutas del flujo:** `/reservar` redirige a `/reservar/servicio` (paso 1) conservando la query. Se crean `/reservar/barbero`, `/reservar/horario` y `/reservar/pago` como placeholders (los completan sus tarjetas). La pestaña "Reservar" queda activa en todo el flujo.
- **Estado de la reserva en curso** (servicio, barbero, día y hora) que se conserva al avanzar, volver y recargar la página, y que descarta las elecciones que dependen de un servicio cuando este cambia.
- **Paso 1 "Selecciona el Servicio"** según Figma:
  - Progreso "Paso 1 de 4".
  - Servicios activos con foto, nombre, descripción y precio **desde** (el menor entre los barberos).
  - Selección única con tarjeta seleccionable (radio); "Continuar" deshabilitado sin selección y lleva al paso 2.
  - Carga, error con "Reintentar" y estado vacío.
- **Entrada desde el Inicio:**
  - `?servicio=<id>`: el servicio queda preseleccionado.
  - `?barbero=<id>`: el barbero queda elegido para el paso 2; la lista muestra solo los servicios que ese barbero ofrece, con **su** precio, y un aviso "Servicios de Mateo Silva · Ver todos" para quitar el filtro.
  - Un id inexistente o inactivo se ignora.
- **Inicio:** el CTA dice "en solo **4** pasos" (inconsistencia §9.2 de `docs/producto.md`).

**Adaptaciones respecto al Figma:** precio "desde" (el final depende del barbero, §3); el Figma repite "Corte Completo" con datos de ejemplo (§9.5). La foto del Figma es la misma para todos; se usa la de cada servicio o el ícono.

**Fuera de alcance:** contenido de los pasos 2–4, creación de la cita y pago.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `reservas`: el flujo de 4 pasos define la entrada con servicio o barbero preelegido y que la reserva en curso se conserva al recargar.

## Impact

- **Código:** `src/app/router.tsx`, `src/pages/booking/` (nuevo), `src/store/booking.ts` (nuevo), `src/components/booking/` (nuevo), `src/components/home/BookCta.tsx` (+ tests).
- **Firestore:** solo lecturas existentes (`services`, `barbers`); sin cambios de reglas ni índices.
