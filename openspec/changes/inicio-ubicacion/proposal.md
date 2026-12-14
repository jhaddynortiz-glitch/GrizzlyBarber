# Proposal: inicio-ubicacion

Tarjeta de Trello: `[cliente] inicio-ubicacion` (https://trello.com/c/8qcvHlLy). Figma: `864-4038`. Reglas: `docs/producto.md` §6.8 (U1–U3).

## Why

El Inicio no dice dónde está la barbería ni cuándo atiende. El cliente solo ve la dirección después de reservar (pase y Mis citas). El Figma aprobado agrega la sección **Nuestra ubicación** para que cualquier visitante sepa cómo llegar antes de reservar.

## What Changes

- Nueva sección **Nuestra ubicación** en el Inicio, visible sin sesión, antes del botón fijo "Agenda tu cita": antetítulo y título, texto de referencia, mapa, nombre, chip de ciudad, dirección, horario de atención y estado **Abierto hoy** / **Cerrado hoy** (hora de Bolivia).
- Botón **"Cómo llegar en Google Maps"** que abre Google Maps con la ubicación.
- `business_config/shop` suma dos campos opcionales: `location` { lat, lng } y `openingHours` (horario de atención por día, mismo formato que el horario de los barberos). El seed, su validación y los tipos se actualizan.
- `mapsUrl` usa las coordenadas cuando existen y, si no, la dirección (comportamiento actual). El pase y Mis citas también se benefician.

Fuera de alcance: editar la ubicación o el horario desde la app (lo hará `[admin] configuracion-del-negocio`), indicaciones paso a paso y varias sucursales.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `catalogo`: agrega el requisito "Ubicación de la barbería en el Inicio" (la capacidad ya cubre lo que muestra el Inicio público).

## Impact

- Frontend: `src/components/home/LocationSection.tsx` (nuevo), `src/pages/HomePage.tsx`, `src/services/shopService.ts`, `src/types/index.ts`.
- Datos: `business_config/shop` (`location`, `openingHours`), `scripts/seed-data.json`, `scripts/lib/seed-validation.mjs`.
- Sin cambios en reglas de Firestore: `business_config` ya es de lectura pública.
- Sin dependencias nuevas ni clave de API.
