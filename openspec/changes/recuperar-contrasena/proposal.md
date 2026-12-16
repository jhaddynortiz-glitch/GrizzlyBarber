# Proposal: recuperar-contrasena

Tarjeta Trello: **[auth] recuperar-contrasena** (https://trello.com/c/1jf0nk1s).

## Why

Hoy "¿Olvidaste tu clave?" en `/login` envía el correo de Firebase en el mismo formulario: si el campo de correo está vacío solo pide escribirlo, no hay pantalla propia, el correo de Firebase sale en el idioma por defecto y el enlace no vuelve a la app. `docs/producto.md` §4.1 ya prevé la pantalla **Recuperar clave** en `/recuperar`. Un usuario que olvidó su contraseña debe poder recuperarla solo, por correo.

## What Changes

- Nueva pantalla **Recuperar contraseña** en `/recuperar` (área pública, como `/login`): campo de correo validado con Zod, botón "Enviar enlace", enlace "Volver a iniciar sesión".
- "¿Olvidaste tu clave?" en `/login` navega a `/recuperar` y lleva el correo ya escrito (por estado de navegación, no en la URL).
- Tras enviar, mensaje neutro: "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña." más la nota fija "Si te registraste con Google, entra con **Continuar con Google**". El mensaje es el mismo exista o no la cuenta y sea cual sea su proveedor.
- Errores claros: correo inválido, demasiados intentos (`auth/too-many-requests`), sin conexión (`auth/network-request-failed`) y un genérico.
- El correo de Firebase sale en **español** (`auth.languageCode = 'es'`) y su enlace vuelve a la app: `continueUrl` = `<origen>/login`.
- Se agrega la dependencia `zod` (está en el stack de `AGENTS.md` y lo pide la tarjeta).

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `auth`: requisito "Recuperación de contraseña" (pantalla propia, mensaje neutro, aviso para Google, errores, idioma y regreso a la app).

## Impact

- Frontend: `src/pages/ForgotPasswordPage.tsx` (nueva), `src/app/router.tsx`, `src/pages/LoginPage.tsx`, `src/services/authService.ts`, tests.
- `package.json`: `zod`.
- Sin cambios en Firestore, reglas ni Functions. Despliegue: solo hosting.

## Fuera de alcance

- Página propia para escribir la nueva contraseña (se usa la página de Firebase del enlace del correo).
- Editar la plantilla del correo en la consola de Firebase (asunto/remitente personalizados).
- Cambiar la contraseña desde el perfil con sesión iniciada.
