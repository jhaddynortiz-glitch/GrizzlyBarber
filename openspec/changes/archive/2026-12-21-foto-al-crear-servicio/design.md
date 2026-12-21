# Design: Foto opcional al crear servicio (`foto-al-crear-servicio`)

## 1. Storage (`storage.rules`)
- En `match /services/{serviceId}/{fileName}`:
  - `allow read: if true;`
  - `allow create, update:` permitir si `request.auth != null && (request.auth.token.get('admin', false) == true || request.auth.token.role == 'barber') && request.resource.size < 5 * 1024 * 1024 && request.resource.contentType.matches('image/.*')`.
  - `allow delete:` mantener exclusivo para `request.auth != null && request.auth.token.get('admin', false) == true`.

## 2. Backend (`functions/src/catalog/service.ts`)
- En `CreateServiceInput` y `parseService`:
  - Agregar `imageUrl?: string`.
  - Si `imageUrl !== undefined && imageUrl !== ''`, validar que sea `string`, `trim()`, longitud `<= 2048` y empiece por `https://`.
- En `createService`:
  - Si `input.imageUrl` está presente y no vacío, incluir `imageUrl: input.imageUrl` en `services/{createdId}`.

## 3. Frontend (`src/`)
- `src/services/barberProfileService.ts`:
  - Agregar `imageUrl?: string` a `CreateServiceInput` de `createService`.
- `src/components/barber-profile/OfferingSheet.tsx`:
  - Reutilizar `uploadServiceImage` de `@/services/adminCatalogService` (si hay archivo seleccionado, subir antes de llamar a `createService` usando `crypto.randomUUID()` como draft key).
  - En modo `creating`, mostrar selector de archivo (`<input type="file" accept="image/*" className="hidden" />`) con vista previa o placeholder de tijeras, botón "Subir foto (opcional)" / "Cambiar foto" y botón "Quitar" si hay foto seleccionada.
  - Limpiar `URL.createObjectURL` en `useEffect` al desmontar o cambiar archivo.
