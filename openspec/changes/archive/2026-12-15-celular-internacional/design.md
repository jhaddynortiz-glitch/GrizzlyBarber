# Design: celular-internacional

## Context

El celular se valida hoy en 5 sitios con `BOLIVIA_MOBILE = /^[67][0-9]{7}$/` (registro, completar perfil, `EditContactSheet`, `WalkInSheet`, `createProfile`), en `firestore.rules` (`^[+]591[67][0-9]{7}$`) y en `functions/src/booking/walkIn.ts`. `PhoneField` tiene el prefijo fijo "BO +591" y 8 dígitos. Decisión del responsable (2026-12-15): +591 por defecto, otros países permitidos, cualquier número válido para el país.

No hay frame de Figma para el selector de país: se sigue el estilo actual del prefijo de `PhoneField` y se usa `BottomSheet` para la lista.

## Decisions

### D1. Regla única `isValidPhone(country, national)`
- `country` es el código ISO de 2 letras (`'BO'`, `'AR'`…); `national` solo dígitos.
- **BO:** `/^[567]\d{7}$/` (regla propia: los metadatos de la librería pueden no incluir aún los números que empiezan con 5).
- **Otro país:** `parsePhoneNumberFromString(national, country)?.isValid()` con `libphonenumber-js/max` (metadatos completos, validan por patrón y no solo por longitud).
- `toE164(country, national)` → `+<código><número>` o `null`.
- `splitPhone(e164)` → `{ country, national }` para editar; un `+591…` siempre da `BO`. Si no se puede interpretar: `{ country: 'BO', national: '' }`.
- `formatPhone(e164)` → `formatInternational()` o el texto tal cual si no se interpreta.

Vive en `src/lib/phone.ts` y, con la misma lógica, en `functions/src/lib/phone.ts` (paquetes separados; mismos tests de casos en ambos).

### D2. `PhoneField` con selector de país
- Nuevas props `country` y `onCountryChange`. El prefijo pasa a ser un botón `<ISO> +<código>` (sin bandera emoji: Windows no la dibuja y muestra las letras del país) con `aria-label="País: <nombre>, cambiar"` que abre `CountryPickerSheet`.
- `CountryPickerSheet` (`src/components/ui/`): `BottomSheet` con un `TextField` de búsqueda y la lista de países (`getCountries()` de la librería; nombre con `Intl.DisplayNames(['es'], { type: 'region' })`). Orden: Bolivia primero, luego alfabético. Filtra por nombre (sin tildes ni mayúsculas), ISO o código numérico.
- `maxLength` 8 para BO; 15 para otros. `autoComplete="tel-national"`.

### D3. Formularios
`RegisterPage` (+ `registerDraft`), `CompleteProfileCard`, `EditContactSheet` y `WalkInSheet` guardan `country` + `national`, validan con `isValidPhone` y envían `toE164(...)`. Mensajes: BO "Celular de 8 dígitos que empiece con 5, 6 o 7."; otro país "Número no válido para <nombre del país>.".

### D4. Servicios
- `createProfile` / `updateContact` reciben el celular ya en E.164 y lo validan con `isE164Valid` (que reusa D1 vía `splitPhone`).
- `registerWalkIn` envía E.164. `walkIn.ts` acepta E.164 y, por compatibilidad con clientes viejos en caché, 8 dígitos sueltos → `+591`. Rechaza lo que no cumpla D1. Se elimina `BOLIVIA_MOBILE` y `toE164Bolivia`.

### D5. Reglas de Firestore
No pueden usar la librería. `validProfile()` exige `phone.matches('^[+][1-9][0-9]{6,14}$')` y, si empieza con `+591`, `^[+]591[567][0-9]{7}$`. La validación por país completa la hacen el cliente y, en walk-in, el servidor. Test de reglas si existe la suite; si no, se prueba en el despliegue de pruebas.

### D6. Mostrar
`ProfilePage` y `ClientFileSheet` muestran `formatPhone(phone)`; el `href="tel:"` sigue con el E.164.

### D7. Tamaño del bundle
`libphonenumber-js/max` pesa ~145 kB sin comprimir. Solo lo importan pantallas con carga diferida (registro, perfil, agenda), así que no entra en el chunk inicial. Se revisa la salida de `vite build`.

## Risks / Trade-offs

- Las reglas de Firestore validan solo la forma E.164 para extranjeros: un cliente que escriba directo a Firestore podría guardar un número con forma correcta pero inválido para su país. No da acceso a nada; solo afecta su propio contacto.
- Los metadatos de la librería cambian con el tiempo; se actualiza la dependencia como cualquier otra.
