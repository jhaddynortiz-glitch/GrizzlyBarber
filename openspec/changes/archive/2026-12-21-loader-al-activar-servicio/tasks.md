# Tasks: Loader al activar o pausar servicio (`loader-al-activar-servicio`)

- [x] Agregar estado `togglingServiceId` en `src/pages/BarberProfilePage.tsx` y mostrar `<Loader2>` con `aria-busy="true"` y `disabled` en el botón circular mientras responde `saveOffering`.
- [x] Agregar tests unitarios en `src/pages/BarberProfilePage.test.tsx` cubriendo el estado de carga y la recuperación tras error.
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate loader-al-activar-servicio` y `npm.cmd run check` hasta pasar sin errores.
