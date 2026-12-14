# Proposal: crear-cuenta

> Tarjeta de Trello: [`[auth] crear-cuenta`](https://trello.com/c/sz9YpxxF) · Épica: Acceso · Figma: [Crear cuenta cliente](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=670-4257) · [barbero](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=670-4575)

## Why

Hoy solo pueden entrar usuarios creados a mano en la consola de Firebase. Los clientes necesitan registrarse solos, y la barbería necesita su **celular** para contactarlos por sus turnos, también cuando entran con Google (que no lo entrega).

## What Changes

- **Pantalla `/registro` según Figma:** badge "GRIZZLY BARBER • ATELIER", título "Crear Cuenta", texto de bienvenida, campos Nombre completo*, Número de celular* (`BO +591`), Correo electrónico*, Contraseña* (mín. 8, con mostrar/ocultar), casilla "Acepto los Términos de Servicio y la Política de Privacidad", botón "CREAR MI CUENTA" y "¿Ya tienes cuenta? Iniciar Sesión".
- **Registro con correo:** crea el usuario en Firebase Auth, guarda su nombre y crea su perfil en Firestore (`users/{uid}`).
- **Registro con Google:** botón "Registrarse con Google"; si al volver de Google falta el celular, la **misma pantalla** pide solo celular y aceptación de términos antes de continuar.
- **Validaciones** por campo en español (nombre, celular boliviano de 8 dígitos que empieza en 6 o 7, correo, contraseña de 8+ caracteres, términos obligatorios) y errores de Firebase (correo ya registrado, contraseña débil, sin conexión).
- Al terminar, vuelve a la ruta pedida (`?redirect=`) o al Inicio.
- **Reglas de Firestore para `users`:** cada usuario solo crea, lee y actualiza **su propio** perfil, con los campos y formatos permitidos, y **sin poder escribir `role`**. Se publican solo las reglas (`firebase deploy --only firestore:rules`).
- `authService` agrega `registerWithEmail`; nuevo `src/services/userProfileService.ts` (perfil en Firestore).
- El tipo `UserProfile` se alinea con `docs/producto.md` §8 (sin `role`: el rol vive en el custom claim).

**Adaptaciones respecto al Figma:**
- El **correo pasa de opcional a obligatorio** (se usa para iniciar sesión; decisión 2026-11-18).
- Se agrega "Registrarse con Google".
- "Términos de Servicio" y "Política de Privacidad" se muestran como texto hasta que existan esas páginas.

**Fuera de alcance:**
- Verificación del correo por email.
- Pedir el celular a quien entra con Google desde la pantalla de **login** sin haberse registrado: se exigirá al reservar (tarjeta `[cliente] reservar-servicio`, regla de la spec `auth`).
- Código de miembro `#GZ-XXXX` y tarjeta de fidelización (tarjetas de perfil y datos).
- Reglas de las demás colecciones (se ajustan en las tarjetas que las usan).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `auth`: se modifica "Registro con email y contraseña" (campos, validaciones y retorno) y se agregan "Registro con Google" y "Perfil del usuario en Firestore".

## Impact

- **Código:** `src/pages/RegisterPage.tsx` (reemplaza la provisional), `src/services/authService.ts`, `src/services/userProfileService.ts` (+ tests), `src/store/session.ts` (retener la redirección mientras se completa el registro), `src/app/redirect.ts`, `src/types/index.ts`.
- **Firestore:** colección `users` (primer uso). `firestore.rules` (bloque `users`) y publicación de reglas.
- **package.json:** script `deploy:rules`.
