# Design: reservar-barbero

## Context

El paso 1 dejó la base: rutas `/reservar/*`, `BookingStepLayout`, `useCatalog`, store `useBooking` (con `selectBarber`, que ya descarta día y hora al cambiar de barbero) y `ServiceOption`. `barbersForService(barbers, serviceId)` devuelve barbero + oferta. Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** paso 2 fiel al Figma reutilizando la base; tarjeta seleccionable común para no duplicar estilos.

**Non-Goals:** disponibilidad (paso 3), cita y pago.

## Decisions

### D1. Tarjeta seleccionable común `OptionCard`
Se extrae de `ServiceOption` el marco (label + radio nativo oculto + foto 66×96 o ícono + indicador circular + borde `primary` al elegir). `ServiceOption` y `BarberOption` solo aportan el contenido. Mismo comportamiento de teclado y foco que el paso 1.

### D2. Contenido de `BarberOption`
Nombre (20 px) + ★ rating (si `ratingCount > 0`); especialidades con `Tag` (máx. 4 en el Figma; se muestran todas con `flex-wrap`); línea de precio "{price} Bs · {durationMinutes} min" en `primary`; "● Turno tarde · Sillón 1" con `shiftLabel` del Inicio. Foto horizontal del barbero recortada con `object-cover` (las fotos son 424×256).

### D3. Guardas del paso
Con el catálogo cargado: si `serviceId` no está en `catalogFor(...)` → `<Navigate to="/reservar/servicio" replace>`. Mientras carga se muestra el esqueleto (no se redirige antes de saber). Un `barberId` guardado que no ofrece el servicio cuenta como no elegido (derivado, sin efecto).

### D4. Orden
Barberos ordenados por rating (desc) y luego por nombre; los sin valoraciones al final.

### D5. Rutas
`/reservar/barbero` pasa a `BarberStepPage` (default export, `lazy`); `PendingStepPage` queda con los pasos 3 y 4.

## Risks / Trade-offs

- La foto horizontal recortada a vertical puede cortar caras → `object-position: center top`; con fotos reales se puede ajustar la imagen exportada.

## Migration Plan

Solo frontend; `npm run check`.

## Open Questions

Ninguna: la disponibilidad se reemplaza por turno y sillón con el mismo criterio aprobado en el Inicio.
