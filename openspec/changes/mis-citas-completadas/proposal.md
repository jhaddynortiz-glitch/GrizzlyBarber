# Proposal: mis-citas-completadas

> Tarjeta de Trello: [`[cliente] mis-citas-completadas-y-valorar`](https://trello.com/c/n8ipRG71) · Épica: Cliente · Figma `269-10382` (lista) y `269-10510` (valorar)

## Why

La pestaña "Completadas" dice "disponible pronto" y los barberos no tienen valoraciones: el rating del Inicio y del paso 2 está vacío. Ahora que el barbero cierra citas (`cobro-de-cita`), el cliente puede ver sus cortes y valorarlos.

## What Changes

- **Pestaña Completadas** (`/citas?tab=completadas`), en vivo, de la más reciente a la más antigua: servicio, barbero, fecha y hora, total pagado y, según el caso, **su valoración** (estrellas, lo destacado y comentario) o el botón **"Valorar corte"**.
- **Hoja "Valorar corte"** según Figma: estrellas 1–5 (obligatorias), **"¿Qué fue lo más destacado?"** (chips de selección múltiple, opcionales) y comentario opcional (máx. 300 caracteres). "Enviar valoración" deshabilitado sin estrellas.
- **Cloud Function `rateAppointment`** (solo el dueño de la cita):
  - Solo citas `completed` y **una sola vez**.
  - Guarda `rating { stars, highlights, comment, createdAt }` en la cita.
  - **Recalcula el rating del barbero** (promedio y cantidad) en la misma transacción.
- Estado vacío "Aún no tienes cortes completados" con "Reservar".

**Supuesto a confirmar:** las opciones de "lo más destacado" no están en `docs/producto.md` y no pude leer el Figma (límite de la API). Propuesta: **Corte preciso · Puntualidad · Buena atención · Ambiente · Limpieza · Buen consejo**. Quedan en una constante y se ajustan al Figma cuando lo vea.

**Fuera de alcance:** editar o borrar una valoración, respuestas del barbero, mostrar comentarios en el perfil público del barbero.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `citas-cliente`: "Valoración del servicio" precisa límites (comentario, opciones) y el recálculo; "Completadas" precisa el contenido de cada cita.

## Impact

- **Functions:** `functions/src/booking/rate.ts` (+ tests de reglas puras), exportada en `index.ts`.
- **Código:** `src/components/appointments/{CompletedAppointmentCard,RateAppointmentSheet}.tsx`, `src/pages/AppointmentsPage.tsx`, `src/services/appointmentService.ts` (`completedFrom`), `src/services/bookingService.ts` (`rateAppointment`, lectura de `rating`), `src/types/index.ts`, tests.
- **Despliegue (responsable):** `npm run deploy:backend`.
