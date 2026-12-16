# Design: ventana-reserva-10-dias

## Contexto

`docs/producto.md` §6.3 (regla A4, decisión 2026-12-15) establece que la ventana de reservas por defecto es de **10 días** (hoy y los **9 días siguientes**), antes de que `[admin] configuracion-del-negocio` permita editarla desde Firestore (`5 · 7 · 10 · 14 · 30`).

## Decisiones Técnicas

### D1. Una sola constante `BOOKING_DAYS = 10` por entorno
- **Frontend (`src/services/availabilityService.ts`):**
  - `export const BOOKING_DAYS = 10;`
  - `bookingDays(now)` genera las 10 claves `"YYYY-MM-DD"` (hoy + 9 días) en hora local.
  - Tanto `useAvailability` (Paso 3 de reserva y cupones `forPair`), como `BarberAgendaPage` (`watchBarberAppointments`) y `BarberProfilePage` consumen `bookingDays(now)` directamente, por lo que quedan sincronizados sin duplicar números mágicos.
- **Backend (`functions/src/booking/rules.ts`):**
  - `export const BOOKING_DAYS = 10;`
  - `validateBooking` valida `request.date >= today && request.date <= addDays(today, BOOKING_DAYS - 1)` (acepta hasta `today + 9`, rechaza `today + 10`, es decir el día 11).
  - El mensaje de error usa la constante: `` `Solo se puede reservar hoy y los ${BOOKING_DAYS - 1} días siguientes.` ``.
  - `functions/src/barber/extraDays.ts` ya importa `BOOKING_DAYS` desde `../booking/rules.js`; su mensaje pasa a `` `Solo puedes habilitar hoy o los ${BOOKING_DAYS - 1} días siguientes.` ``.

### D2. Generación de slots e índices de Firestore (sin cambios de esquema)
- **Slots bajo demanda:** La colección `slots/{barberId}_{date}_{HH00}` no pre-crea documentos vacíos; solo existen documentos para bloques retenidos (`held`), reservados (`booked`), `walk_in` o bloqueados (`blocked`). Los bloques libres de los 10 días se calculan en memoria a partir del horario del barbero (`blockStartsOn`) menos los slots ocupados.
- **Consultas `in` e índices:**
  - `watchTakenSlots` ejecuta `where('barberId', '==', barberId), where('date', 'in', days)` sobre `slots`.
  - `watchBarberAppointments` ejecuta `where('barberId', '==', barberId), where('date', 'in', days)` sobre `appointments` (índice compuesto `barberId ASC, date ASC` ya definido en `firestore.indexes.json`).
  - Firestore admite hasta **30 elementos** en cláusulas `in` (e incluso el límite histórico era 10), por lo que un arreglo `days` de longitud `10` funciona en una sola suscripción en tiempo real sin particionar consultas ni añadir índices.

### D3. Interfaz Mobile-First y textos visibles
- **`DayPicker.tsx` (Figma `269:6648`):**
  - Ya utiliza un carrusel horizontal táctil (`-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 pt-2 [scrollbar-width:none]`) con tarjetas de ancho fijo (`w-[105px] shrink-0`, `h-[125px]`). Con 10 días el usuario desliza horizontalmente en móvil manteniendo el tamaño táctil original de cada tarjeta y su `aria-label` con fecha completa (`martes, 16 de diciembre, 5 cupos`), lo que distingue sin ambigüedad días de la semana repetidos entre la primera y segunda semana.
- **`AgendaDayPicker.tsx` y `BarberProfilePage.tsx`:**
  - Ambos selectores ya usan contenedores `flex overflow-x-auto [scrollbar-width:none]` con ítems de ancho mínimo fijo (`min-w-[72px]` y `w-[105px] shrink-0`), soportando 10 días con scroll horizontal limpio en móvil.
- **Textos actualizados:**
  - `ScheduleStepPage.tsx`: mensaje sin disponibilidad pasa de `"en los próximos 5 días"` a `` `en los próximos ${BOOKING_DAYS} días` `` (incluyendo cuando hay un cupón para 2 personas activo).
  - `src/content/legal.ts`: sección *"3. Reservas"* actualiza *"cuatro días siguientes"* a *"nueve días siguientes"* para mantener coherencia con la regla vigente.
  - Comentarios JSDoc en `availabilityService.ts`, `useAvailability.ts`, `DayPicker.tsx`, `AgendaDayPicker.tsx` y descripción en `docs/componentes.md`.
