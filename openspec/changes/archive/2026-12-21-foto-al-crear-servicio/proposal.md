# Proposal: Foto opcional al crear servicio (`[barbero] foto-al-crear-servicio`)

- **Tarjeta de Trello:** [`[barbero] foto-al-crear-servicio`](https://trello.com/c/xQJXiWZU/117-barbero-foto-al-crear-servicio)
- **Specs afectadas:** `openspec/specs/perfil-barbero/spec.md`, `openspec/specs/catalogo/spec.md`

## Qué se va a hacer

Permitir que el barbero suba una foto opcional cuando crea un servicio nuevo desde `/barbero/perfil` ("Agregar servicio" en `OfferingSheet`):

1. **Reglas de Storage (`storage.rules`):**
   - Permitir que el rol `barber` (además de `admin: true`) suba/actualice imágenes en `/services/{serviceId}/{fileName}` (`< 5 MB`, `image/.*`), manteniendo la eliminación exclusiva para `admin: true`.
2. **Backend (`functions/src/catalog/service.ts`):**
   - Aceptar `imageUrl?: string` opcional en `parseService` y `createService`, validando que sea una URL HTTPS válida (o vacía) y guardándola en `services/{id}` cuando se proporcione.
3. **Frontend (`src/services/barberProfileService.ts` y `src/components/barber-profile/OfferingSheet.tsx`):**
   - Reutilizar `uploadServiceImage` (validando tipo `image/*` y `< 5 MB`).
   - En `OfferingSheet` (solo en modo creación), agregar el selector opcional de foto con vista previa y botón para quitarla; si no se elige foto, se conserva el comportamiento por defecto (ícono de tijeras).

## Por qué

Los servicios creados por barberos hoy aparecen sin foto en la carta de servicios. Reutilizar la infraestructura de Storage ya construida en `[admin] catalogo-base` permite que tengan imagen propia desde el momento de creación.

## Fuera de alcance

- Editar o eliminar fotos de servicios existentes del catálogo base desde el perfil del barbero (sigue siendo exclusivo del Admin en `ServiceFormSheet`).
