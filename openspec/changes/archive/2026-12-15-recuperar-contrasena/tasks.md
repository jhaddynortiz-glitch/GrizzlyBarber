# Tasks: recuperar-contrasena

## 1. Servicio y dependencia

- [x] 1.1 Agregar `zod` a `package.json` (`npm install zod`).
- [x] 1.2 `authService.sendPasswordReset`: `auth.languageCode = 'es'`, `continueUrl` = `<origen>/login`; sigue tratando `auth/user-not-found` como éxito.
- [x] 1.3 `resetErrorMessage(error)` con los mensajes del requisito. Tests en `authService.test.ts` (idioma, `continueUrl`, user-not-found neutro, mensajes).

## 2. Pantalla

- [x] 2.1 Esquema Zod del correo y `src/pages/ForgotPasswordPage.tsx` (D2, D4, D6, D7).
- [x] 2.2 Ruta `/recuperar` en el grupo público de `src/app/router.tsx`.
- [x] 2.3 `LoginPage`: "¿Olvidaste tu clave?" pasa a ser un enlace a `/recuperar` con el correo en el estado de navegación; quitar el envío en línea.
- [x] 2.4 Tests `ForgotPasswordPage.test.tsx`: correo precargado, correo inválido sin llamar a Firebase, mensaje neutro con aviso de Google, too-many-requests, sin conexión, genérico, volver al login. Ajustar `LoginPage.test.tsx`.

## 3. Calidad

- [x] 3.1 `npx @fission-ai/openspec validate recuperar-contrasena` sin errores.
- [x] 3.2 `npm run check` pasa.
- [x] 3.3 Probar con un correo real contra `prueba-435d6` (probado en local el 2026-12-15: llega en español, el enlace vuelve a `/login` y se entra con la contraseña nueva; Gmail lo dejó en spam).

## Workflow follow-up

- `/opsx-verify`, `/opsx-archive recuperar-contrasena`, mover la tarjeta.
