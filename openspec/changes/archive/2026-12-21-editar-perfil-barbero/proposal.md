# Proposal: Editar perfil del barbero (`[barbero] editar-perfil-barbero`)

- **Tarjeta de Trello:** [`[barbero] editar-perfil-barbero`](https://trello.com/c/FMco1opB/120-barbero-editar-perfil-barbero)
- **Spec afectada:** `openspec/specs/perfil-barbero/spec.md`

## Qué se va a hacer

Permitir que el barbero edite su ficha pública directamente desde `/barbero/perfil`:

1. **Storage (`storage.rules`):**
   - Agregar regla para `/barbers/{barberId}/{fileName}` con lectura pública, escritura (`create, update`) permitida solo al barbero dueño (`role == 'barber' && barberId == barberId`) o `admin: true` para imágenes `< 5 MB`, y `delete` solo para `admin: true`.
2. **Backend (`functions/src/barber/profile.ts` y `functions/src/index.ts`):**
   - Nueva Cloud Function `updateBarberProfile` protegida con `requireBarber` y validada con Zod (`name`, `rank`, `bio`, `specialties`, `imageUrl?`).
   - Actualiza únicamente los campos públicos de `barbers/{barberId}` sin alterar `rating`, `cutsCount`, `chairNumber`, `active` ni `userId`.
3. **Frontend (`src/`):**
   - `uploadBarberImage` y `updateBarberProfile` en `src/services/barberProfileService.ts`.
   - Nuevo componente `EditBarberProfileSheet` en `src/components/barber-profile/EditBarberProfileSheet.tsx` (foto con vista previa y botón quitar, nombre, rango/título, bio corta y especialidades).
   - Botón **"Editar"** en la cabecera "Mi perfil" de `src/pages/BarberProfilePage.tsx`, recargando el catálogo tras guardar para reflejar los cambios en Inicio y Paso 2 de reserva.

## Por qué

Actualmente los barberos dados de alta desde el panel admin o por seed no pueden actualizar su foto, nombre público, rango, bio ni especialidades sin intervención técnica.

## Fuera de alcance

- Edición de `chairNumber`, `rating`, `cutsCount` o `active` por el barbero (siguen siendo calculados o gestionados por el servidor/admin).
