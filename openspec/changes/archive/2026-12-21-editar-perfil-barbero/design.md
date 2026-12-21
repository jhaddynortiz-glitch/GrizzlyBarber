# Design: Editar perfil del barbero (`editar-perfil-barbero`)

## 1. Storage (`storage.rules`)
- `match /barbers/{barberId}/{fileName}`:
  - `allow read: if true;`
  - `allow create, update:` `request.auth != null && (request.auth.token.get('admin', false) == true || (request.auth.token.role == 'barber' && request.auth.token.barberId == barberId)) && request.resource.size < 5 * 1024 * 1024 && request.resource.contentType.matches('image/.*')`.
  - `allow delete:` `request.auth != null && request.auth.token.get('admin', false) == true`.

## 2. Backend (`functions/src/barber/profile.ts`)
- `updateBarberProfileSchema` (Zod):
  - `name`: string trimmed, 3..40 chars.
  - `rank`: string trimmed, 2..30 chars.
  - `bio`: string trimmed, 0..160 chars.
  - `specialties`: array of trimmed strings (0..8 ítems, cada uno 2..30 chars, deduplicados sin distinguir mayúsculas).
  - `imageUrl`: string opcional (`''`, `https://...` o `/images/barbers/...`, `<= 2048`).
- `updateBarberProfile(db, barberId, input)`:
  - Verifica que `barbers/{barberId}` exista; si no, `BookingError('not-found', ...)`.
  - Actualiza `name`, `rank`, `bio`, `specialties`, `imageUrl` (o `FieldValue.delete()` si viene vacío `""`), `updatedAt: FieldValue.serverTimestamp()`.
- Exportar `updateBarberProfile` en `functions/src/index.ts` usando `requireBarber(request)`.

## 3. Frontend (`src/`)
- `src/services/barberProfileService.ts`:
  - `uploadBarberImage(barberId, file)`: valida `image/*` y `< 5 MB`, sube a `barbers/${barberId}/${Date.now()}-${cleanName}` y retorna `getDownloadURL`.
  - `updateBarberProfile(input)`: llama a `httpsCallable(functions, 'updateBarberProfile')`.
- `src/components/barber-profile/EditBarberProfileSheet.tsx`:
  - `BottomSheet` con foto actual/preview (y botón "Subir foto" / "Quitar"), `TextField` para Nombre, Rango/título, Bio corta y Especialidades (texto separado por comas o chips agregables).
- `src/pages/BarberProfilePage.tsx`:
  - Botón "Editar" en la sección "Mi perfil" que abre `EditBarberProfileSheet`.
  - Al guardar, cierra la hoja, incrementa `catalogVersion` y muestra aviso de confirmación.
- `docs/componentes.md`: registrar `EditBarberProfileSheet`.
