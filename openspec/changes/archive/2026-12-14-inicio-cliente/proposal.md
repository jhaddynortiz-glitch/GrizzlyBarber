# Proposal: inicio-cliente

> Tarjeta de Trello: [`[cliente] inicio`](https://trello.com/c/hGMmKV5u) · Épica: Cliente · Figma `426-14704` (Inicio) y `577-14637` (Hero Card)

## Why

El Inicio es la primera pantalla de la app y hoy es un placeholder. Ya existen servicios y barberos reales en Firestore (`modelo-firestore-y-seed`), así que el Inicio puede mostrarlos, invitar a reservar y, si el cliente tiene sesión, mostrar su próximo turno y su tarjeta de fidelización.

## What Changes

- **Pantalla Inicio (`/`)** según Figma, visible con y sin sesión:
  - Hero "El arte del corte · Tradicional & Moderno" con foto.
  - "Tu próximo turno confirmado" (solo con sesión): servicio, barbero, fecha, horario y precio; "Ver detalles" lleva a **Mis Citas**. Sin turno: estado vacío con "Reservar".
  - "Cortes y servicios": servicios activos con foto, badge TOP, descripción, duración y precio **desde**; "Sumar" inicia la reserva con ese servicio.
  - "Nuestros barberos": carrusel horizontal con foto, rating, rango, especialidades, biografía y **turno y sillón** (en lugar de "Disp. Hoy"); "Elegir" inicia la reserva con ese barbero.
  - "La experiencia Grizzly": tres tarjetas estáticas del diseño.
  - Tarjeta Grizzly (solo con sesión): **sellos sobre 5** en lugar de "Puntos 250/300".
  - CTA "Agenda tu cita".
- **Imágenes:** fotos del hero, de servicios y de barberos exportadas del Figma a `public/images/`; el seed guarda la ruta (`imageUrl`) en cada servicio y barbero. Sin foto se muestra un ícono.
- **Lecturas:** próximo turno del cliente (`appointments` del propio cliente) y sellos (`users/{uid}.loyalty`).
- Sin sesión, "Sumar", "Elegir" y "Agenda tu cita" llevan al login y vuelven a la reserva.

**Adaptaciones respecto al Figma (decididas con el responsable el 2026-11-22):**
- "Disp. Hoy 16:30" → "Turno tarde · Sillón 1". La disponibilidad real llega con `[cliente] reservar-dia-y-hora`.
- "Ver detalles" → navega a Mis Citas (el detalle con "Cancelar" pertenece a `[cliente] cancelar-cita`).
- "Puntos Grizzly 250/300" → tarjeta de 5 sellos (`docs/producto.md` §6.6).
- "Reserva inmediata con Pase QR … Apple/Google Wallet": se quita la mención a Wallet (fuera de alcance, §2).

**Fuera de alcance:** disponibilidad horaria, detalle de la cita y cancelación, servicios gratis disponibles (colección `rewards`, sin reglas aún), preselección dentro del flujo de reserva (la leerán las tarjetas de reserva).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `catalogo`: la carta del Inicio es visible sin sesión y muestra imagen por servicio y barbero.
- `citas-cliente`: el próximo turno del Inicio define su estado vacío y "Ver detalles".
- `fidelizacion`: en el Inicio se muestran solo los sellos (los servicios gratis llegan con su tarjeta).

## Impact

- **Código:** `src/pages/HomePage.tsx`, nuevos componentes en `src/components/home/`, `src/services/appointmentService.ts` (nuevo), `src/services/catalogService.ts`, `src/types/index.ts` (+ tests).
- **Datos:** `scripts/seed-data.json` y `scripts/lib/seed-validation.mjs` (`imageUrl`); el responsable vuelve a ejecutar `npm run seed`.
- **Assets:** `public/images/` (hero, 4 servicios, 3 barberos).
- **Firestore:** sin cambios de reglas; la consulta del próximo turno usa el índice existente `clientId ASC, date DESC`.
