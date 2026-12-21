# Tasks: Editar perfil del barbero (`editar-perfil-barbero`)

- [x] Agregar regla de Storage para `/barbers/{barberId}/{fileName}` en `storage.rules`.
- [x] Crear `functions/src/barber/profile.ts` con validación Zod y `updateBarberProfile`, y exportarla en `functions/src/index.ts`.
- [x] Agregar `uploadBarberImage` y `updateBarberProfile` en `src/services/barberProfileService.ts`.
- [x] Crear `src/components/barber-profile/EditBarberProfileSheet.tsx`, integrarlo en `src/pages/BarberProfilePage.tsx` y registrarlo en `docs/componentes.md`.
- [x] Agregar tests unitarios en `functions/src/barber/profile.test.ts` y `src/pages/BarberProfilePage.test.tsx`.
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate editar-perfil-barbero` y `npm.cmd run check` hasta pasar sin errores.
