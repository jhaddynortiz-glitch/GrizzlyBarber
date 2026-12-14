# Proposal: perfil-barbero-pantalla

> Tarjeta de Trello: [`[barbero] perfil`](https://trello.com/c/1BTkW8OO) · Épica: Barbero · Figma `41-16709`

## Why

`/barbero/perfil` es un placeholder. El diseño aprobado en Figma (41-16709, revisado el 2026-11-27) define un perfil centrado en la **disponibilidad** y la **oferta** del barbero: hoy no puede marcar un día como inactivo, bloquear una hora ni decidir qué servicios ofrece y a qué precio; todo eso solo se cambia con el seed.

> La tarjeta de Trello describía una versión anterior (pausa, turno, alertas VIP, sillón). El responsable decidió seguir **solo el Figma** (2026-11-27).

## What Changes

- **Pantalla Perfil del barbero** según Figma:
  - **Encabezado:** foto, nombre, ★ rating (o "Sin valoraciones") y "N cortes realizados".
  - **Disponibilidad de días:** hoy y los 4 siguientes con sus **cupos**; interruptor **"Inactivo todo el día"** para el día elegido (los días inactivos se ven tachados). Si el día tiene citas confirmadas, se avisa y **se conservan**.
  - **Disponibilidad de horas:** bloques del turno con su estado: **"Cita: Nombre"**, **"Disponible"**, **"Inactivo"** (bloqueado) y la marca **"Ahora"**; los que ya pasaron se atenúan. Se elige un bloque y **"Bloquear hora"** / **"Desbloquear hora"**.
  - **Mis servicios:** los servicios del catálogo que ofrece (marcados) con **su precio**; marcar/desmarcar activa o pausa la oferta; **tocar un servicio** abre la edición de **precio y duración** (45–60 min); **"Agregar servicio"** suma uno del catálogo que aún no ofrece.
  - **Cerrar sesión** (no está en el Figma; se mantiene al final).
- **Bloqueo de horas:** documento en `slots` con `status: 'blocked'` que crea/borra el propio barbero (reglas). Clientes y servidor ya lo tratan como ocupado; la agenda lo muestra "Bloqueado".
- **Días inactivos:** `barbers.blockedDates`; el barbero edita solo ese campo (reglas). La reserva (cliente y servidor) ya lo respeta.
- **Cloud Function `setOffering`:** el barbero crea o edita su oferta de un servicio (precio > 0, duración 45–60, activo/pausado); validación en el servidor. Las citas existentes conservan su precio (§6.2 S3).
- **Seed:** al volver a ejecutarlo ya no pisa la oferta ni los días inactivos que el barbero editó.

**Adaptaciones respecto al Figma:** horarios en 24 h (§9.11); se quita "Caja" de la barra (no aprobada); el texto de ayuda bajo "Inactivo todo el día" del Figma es de otra pantalla y se reemplaza por "Los clientes no podrán reservar este día".

**Fuera de alcance:** cambiar turno o días laborables, pausa, alertas VIP, preferencias de sillón (no están en el diseño), foto propia, crear servicios nuevos fuera del catálogo.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `perfil-barbero`: la pantalla sigue el Figma (disponibilidad de días y horas, mis servicios); la oferta se edita desde el perfil vía servidor.

## Impact

- **Functions:** `functions/src/catalog/offering.ts` (+ tests), `index.ts`.
- **Reglas:** `slots` (bloqueo por el barbero), `barbers` (solo `blockedDates`).
- **Código:** `src/pages/BarberProfilePage.tsx` (+ test), `src/components/barber-profile/*`, `src/services/barberProfileService.ts` (+ tests), `availabilityService` y agenda (`blocked`), `useCatalog` (catálogo completo), `scripts/lib/seed-validation.mjs`.
- **Despliegue (responsable):** `npm run deploy:backend`.
