# Proposal: agregar-barbero

**Tarjeta Trello:** `[admin] agregar-barbero` (https://trello.com/c/g0Xz1vRg)

## Por qué

Actualmente la app ya cuenta con la lista y detalle de barberos (`/admin/barberos`, implementada en `gestion-barberos`), pero el botón **+ Agregar** abre un marcador `ComingSoon`, obligando a usar el script `scripts/set-barber.mjs` para asignar el rol a una cuenta existente. El dueño necesita convertir en barbero a cualquier usuario ya registrado buscando por correo, asignándole un número de sillón libre desde el panel.

## Qué cambia

- **Cloud Functions (`functions/src/admin/barbers.ts` + `index.ts`):**
  - `lookupUserByEmail`: protegida con `requireAdmin`, valida correo con Zod, consulta Firebase Auth (`getUserByEmail`) y `users/{uid}`, devolviendo nombre, celular, rol actual (`Cliente`, `Barbero`, con `· Admin` si tiene `admin: true`) e indicador `isBarber`.
  - `assignBarber`: protegida con `requireAdmin`, valida `uid` y `chairNumber` (1–99) con Zod, verifica que el usuario no sea ya barbero y que el sillón no esté ocupado por otro barbero activo, crea `barbers/{id}` con perfil inicial sin jornada ni servicios activos (`offerings: {}`, `schedule: null`, `workDays: []`), asigna los claims `role: 'barber'` y `barberId` preservando `admin: true` si existe, y registra `assign-barber` en `adminLog`.
- **Visibilidad pública de barberos sin configurar (`src/services/catalogService.ts` + `src/components/home/BarbersCarousel.tsx`):**
  - Un barbero recién agregado no aparece en el Inicio ni en los pasos de reserva hasta tener jornada configurada y al menos un servicio activo en su oferta, aunque sí aparece en `/admin/barberos` y puede entrar a `/barbero/perfil` para configurarse.
- **UI (`/admin/barberos` + `src/components/admin/barbers/AddBarberSheet.tsx`):**
  - Hoja **Agregar barbero** fiel a Figma `37:6838`: buscador por correo, tarjeta de cuenta encontrada con iniciales, celular, rol actual y badge `✓ Existe` (o errores claros si no existe o ya es barbero), selector `− / +` de sillón con validación de sillón ocupado, y botón **Asignar rol de barbero**.
- **Tests:** unitarios en `functions/src/admin/barbers.test.ts`, `src/pages/admin/AdminBarbersPage.test.tsx` y `src/services/catalogService.test.ts`.

## Fuera de alcance

- Crear cuentas nuevas desde cero (el barbero debe haber creado su cuenta previamente).
- Configurar su horario o activar servicios desde esta hoja (corresponde a `[admin] agenda-y-servicios-del-barbero` o al propio barbero en `/barbero/perfil`).
- Reemplazar `scripts/set-barber.mjs` (sigue funcionando como herramienta CLI).
