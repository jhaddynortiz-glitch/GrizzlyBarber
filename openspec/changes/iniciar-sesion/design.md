# Design: iniciar-sesion

## Context

- Figma 670:4123 (API): columna de 372 px con padding 20; logo circular 112 px sobre `surface-high` con sombra; título Space Grotesk 28/700 tracking -0.7 `on-surface`; subtítulo Plus Jakarta 14 `on-surface-variant` centrado; formulario con separación 16; etiquetas Space Grotesk 12/600 tracking 0.72 en formato normal; campos `surface-low` 48 px `rounded-xl`; checkbox dorado 20 px; CTA degradado `primary-container → primary` 48 px texto `on-primary` 14/600; pie "¿Aún no eres miembro del club?" + "Regístrate aquí" dorado; Términos · Privacidad en `outline` 12.
- Ya existen: `RouteGuard` (`public` redirige si hay sesión), store de sesión con el rol, componentes base (`TextField`, `PasswordField`, `Checkbox`, `Button gradient`).
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** login funcional con correo y Google, fiel al Figma, accesible, con mensajes claros y retorno a la ruta pedida.

**Non-Goals:** registro, perfil, roles; colecciones de Firestore (no aplica).

## Decisions

### D1. `authService` como única puerta a Firebase Auth
`src/services/authService.ts`: `signInWithEmail(email, password, remember)`, `signInWithGoogle(remember)`, `sendPasswordReset(email)` y `authErrorMessage(error)`. Las pantallas no importan `firebase/auth` directamente → se testean simulando el servicio.

### D2. Persistencia con "Recordarme"
`setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)` antes de cada ingreso. Por defecto marcado (comodidad en el celular del cliente).

### D3. Google: ventana emergente con alternativa de redirección
`signInWithPopup` con `GoogleAuthProvider`; si el navegador la bloquea (`auth/popup-blocked`), `signInWithRedirect`. Cerrar la ventana (`auth/popup-closed-by-user`, `auth/cancelled-popup-request`) no muestra error.

### D4. La navegación tras el login la hace la guarda, no la pantalla
Al iniciar sesión, el store pasa a `signed-in` y `RouteGuard area="public"` redirige. `resolveRedirect` lee `?redirect=`: lo acepta solo si empieza con `/` (no `//`) y su área coincide con el rol (`/barbero/*` → barbero; `/reservar`, `/citas`, `/perfil` → cliente); si no, inicio del rol. Una sola regla para todas las entradas al login.

### D5. Mensajes de error (español)
| Código de Firebase | Mensaje |
| :-- | :-- |
| `auth/invalid-credential`, `auth/wrong-password`, `auth/user-not-found`, `auth/invalid-email` | Correo o contraseña incorrectos. |
| `auth/too-many-requests` | Demasiados intentos. Espera unos minutos o restablece tu contraseña. |
| `auth/network-request-failed` | No hay conexión. Revisa tu internet e inténtalo de nuevo. |
| `auth/user-disabled` | Esta cuenta está deshabilitada. Contacta a la barbería. |
| otro | No pudimos iniciar sesión. Inténtalo de nuevo. |

La validación local (correo vacío o con formato inválido, contraseña vacía) se muestra en cada campo antes de llamar a Firebase. Errores de Firebase: en un aviso `role="alert"` sobre el botón.

### D6. Restablecer contraseña
"¿Olvidaste tu clave?" usa el correo escrito: si está vacío o es inválido, marca el campo ("Escribe tu correo para enviarte el enlace"); si es válido, llama a `sendPasswordResetEmail` y muestra siempre "Si existe una cuenta con ese correo, te enviamos un enlace para restablecer tu contraseña", incluso si Firebase responde que no existe.

### D7. Ajustes a `TextField`
- `labelAside`: contenido a la derecha de la etiqueta (enlace "¿Olvidaste tu clave?"); sustituye internamente a "Opcional".
- `labelStyle`: `caps` (por defecto, como en Crear cuenta) o `normal` (como en este diseño).

### D8. Estado de envío
Mientras se procesa, el botón muestra `loading` y los campos quedan deshabilitados; evita envíos dobles.

## Risks / Trade-offs

- **[Proveedores no activados en Firebase]** → Sin "Correo/contraseña" y "Google" activos, Firebase responde `auth/operation-not-allowed`; se documenta en el README y se muestra el mensaje genérico.
- **[Ingreso con Google crea la cuenta]** → Un usuario nuevo con Google entra sin celular; la tarjeta `crear-cuenta` agrega el paso para completarlo.
- **[Para probar hace falta un usuario]** → Se crea desde la consola de Firebase (Authentication → Agregar usuario) o con Google.

## Migration Plan

Reemplaza la página provisional de `/login`. Sin datos.
