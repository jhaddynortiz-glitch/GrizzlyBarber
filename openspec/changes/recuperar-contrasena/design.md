# Design: recuperar-contrasena

## Context

`authService.sendPasswordReset(email)` ya existe (trata `auth/user-not-found` como éxito) y `LoginPage` lo llama desde el botón "¿Olvidaste tu clave?". Falta pantalla propia, idioma, `continueUrl`, errores propios y el aviso para cuentas de Google. No hay frame de Figma (`docs/producto.md` §4.1 marca "Recuperar clave" como ❓ sin diseño y §9.10 lo lista entre los diseños faltantes).

## Goals / Non-Goals

**Goals:** pantalla `/recuperar`, mensaje neutro, errores claros, correo en español que vuelve a `/login`.

**Non-Goals:** página propia de nueva contraseña, plantilla del correo, cambio de contraseña con sesión.

## Decisions

### D1. Ruta y layout
`/recuperar` dentro del grupo `RouteGuard area="public"` + `PublicLayout`, junto a `/login` y `/registro` (quien tiene sesión es redirigido igual que en `/login`). Carga diferida con `page(() => import('@/pages/ForgotPasswordPage'))`.

### D2. Diseño visual sin Figma
Se reutiliza la estructura de `LoginPage`: logo circular, título `text-[28px]` "Recuperar contraseña", texto de apoyo, `TextField` de correo con icono `Mail`, `Button variant="gradient"` "Enviar enlace", enlace "Volver a iniciar sesión" con el mismo estilo de link, y `LegalLinks` al pie. Mensajes con los mismos bloques `role="alert"` / `role="status"` de `LoginPage`. Solo tokens existentes. Cuando exista el frame en Figma se ajusta en otra tarjeta.

### D3. Correo precargado
`LoginPage` cambia el botón por un `Link to="/recuperar" state={{ email }}`. `ForgotPasswordPage` lee `useLocation().state?.email` como valor inicial. No va en la URL para no dejar el correo en el historial ni en logs.

### D4. Validación con Zod
`src/pages/forgotPasswordSchema.ts` (o junto a la página): `z.object({ email: z.string().trim().email('Ingresa un correo válido.') })`. Se valida en el submit; si falla no se llama a Firebase.

### D5. Servicio
`sendPasswordReset(email)` en `authService`:
- `auth.languageCode = 'es'` antes de enviar (plantilla localizada de Firebase).
- `actionCodeSettings = { url: \`${window.location.origin}/login\` }` → botón "Continuar" en la página de Firebase vuelve a la app. Los dominios `localhost`, `*.web.app` y `*.firebaseapp.com` ya están autorizados; un dominio propio deberá agregarse en la consola.
- `auth/user-not-found` sigue siendo éxito (neutro).
- Nuevo `resetErrorMessage(error)` con los mensajes del requisito (too-many-requests, network, genérico; `auth/invalid-email` → "Ingresa un correo válido.").

### D6. Cuentas de solo Google
No se puede saber el proveedor sin revelar si la cuenta existe (Firebase protege contra la enumeración de correos). Por eso el aviso de Google es **fijo** dentro del mensaje de confirmación, para todos. Esto cumple a la vez "mensaje neutro" y "las cuentas de Google entran con Google" de la tarjeta.

### D7. Tras enviar
El formulario queda visible (se puede reenviar) y el botón muestra `loading` mientras se envía; el mensaje de confirmación reemplaza a cualquier error previo.

## Risks / Trade-offs

- Si un usuario de solo Google usa el enlace, Firebase le permite crear una contraseña para su cuenta. Es el comportamiento estándar de Firebase y no se bloquea.
- Sin Figma, la pantalla sigue el estilo del login; puede necesitar ajustes cuando exista el diseño.
