# Tasks: Foto opcional al crear servicio (`foto-al-crear-servicio`)

- [x] Actualizar `storage.rules` para permitir `create, update` de imágenes `< 5 MB` en `/services/{serviceId}/{fileName}` al rol `barber` (manteniendo `delete` solo para `admin`).
- [x] Actualizar `parseService` y `createService` en `functions/src/catalog/service.ts` para validar y persistir `imageUrl?: string`.
- [x] Actualizar `createService` en `src/services/barberProfileService.ts` y agregar el selector de foto opcional con vista previa en `src/components/barber-profile/OfferingSheet.tsx`.
- [x] Agregar tests unitarios en `functions/src/catalog/service.test.ts` y `src/pages/BarberProfilePage.test.tsx`.
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate foto-al-crear-servicio` y `npm.cmd run check` hasta pasar sin errores.
