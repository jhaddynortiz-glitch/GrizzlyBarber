# Design: correcciones-navegacion-y-ui-terminos-privacidad

## Contexto y Causa Raíz

El análisis del código actual identificó la causa directa de los tres problemas reportados en QA (tarjeta Trello `#108`, seguimiento de `#84`):

1. **Retorno al Home en lugar de Crear Cuenta (`RegisterPage.tsx` + `AppHeader.tsx`):**
   - `RegisterPage.tsx` abría `/terminos` y `/privacidad` con `<a href="..." target="_blank" rel="noreferrer">` para evitar perder los campos del formulario.
   - Al abrirse en una pestaña nueva, `window.history.state?.idx` es `0`. En `AppHeader.tsx`, el botón "Volver" evalúa `(window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/')`, por lo que siempre redirigía a `/` (Home).
2. **Efecto raro de escala al abrir Términos o Políticas:**
   - Abrir `<a target="_blank">` en navegadores móviles / PWA dispara la animación nativa de apertura de nueva pestaña (zoom/escala) y recarga desde cero el documento HTML + bundle React.
3. **Ausencia de loader en tiempos de espera de rutas diferidas:**
   - `router.tsx` usa `HydrateFallback: SplashScreen`, que en React Router v7 solo se muestra en la hidratación inicial. Durante navegaciones SPA hacia rutas `lazy`, React Router mantiene la vista anterior sin mostrar `SplashScreen` mientras el chunk descarga.
4. **Botón "Entendido, volver" al final del documento:**
   - El diseño en Figma (`node-id=82-6084`) incorpora un botón full-width oscuro (`variant="secondary"`, `size="lg"`, `fullWidth`) con texto **"Entendido, volver"** debajo del bloque "Ver también".

## Decisiones Técnicas

### D1. Navegación interna SPA y helper de retorno (`src/lib/legalNavigation.ts` o `useLegalBack`)
- Crear un helper/hook compartido `useLegalBack()` y función pura `resolveSafeOrigin(state: unknown): string | null`:
  - Valida que `state?.from` sea un string que comience con `/` y NO con `//` (misma protección contra open-redirect usada en `auth`).
  - Al ejecutar `goBack()`:
    1. Si existe un `from` válido en `location.state`, ejecuta `navigate(from)`.
    2. Si no existe `from`, pero `(window.history.state as { idx?: number } | null)?.idx` es mayor a `0`, ejecuta `navigate(-1)`.
    3. Caso contrario (acceso directo sin historial), ejecuta `navigate('/')`.
- En `LegalLinks.tsx` y `RegisterPage.tsx`:
  - Usar `<Link to="/terminos" state={{ from: `${pathname}${search}` }}>` y `<Link to="/privacidad" state={{ from: `${pathname}${search}` }}>` (sin `target="_blank"`).
- En `LegalDocumentView.tsx`:
  - Los enlaces de "Ver también" usan `<Link to="/terminos" replace state={location.state}>` y `<Link to="/privacidad" replace state={location.state}>`, conservando el `from` original sin apilar entradas legales en el historial, y hacen `window.scrollTo({ top: 0 })` al cambiar de documento.

### D2. Reutilización de `AppHeader` y botón "Entendido, volver"
- `AppHeader.tsx`: agregar prop opcional `onBack?: () => void`. Si se recibe, el botón "Volver" la invoca; si no, mantiene el comportamiento actual (`idx ? navigate(-1) : navigate('/')`).
- `LegalLayout` (`src/app/layouts.tsx`): usar `const goBack = useLegalBack()` y pasarlo como `<AppHeader showBack onBack={goBack} />`.
- `LegalDocumentView.tsx`:
  - Reutilizar `Button` de `@/components/ui` (respetando `docs/componentes.md`, sin colores hexadecimales sueltos):
    ```tsx
    <Button variant="secondary" size="lg" fullWidth onClick={goBack}>
      Entendido, volver
    </Button>
    ```
  - Ubicado al final del `<article>`, debajo del párrafo "Ver también", con espaciado consistente (`pb-8`) en móvil.

### D3. Preservación del borrador de registro (`src/store/registerDraft.ts`)
- Store Zustand en memoria (`useRegisterDraft`), sin persistir contraseñas en `localStorage`/`sessionStorage`:
  - Estado: `name`, `phone`, `email`, `password`, `terms` (solo en memoria RAM de la SPA mientras el usuario navega a `/terminos` o `/privacidad` y vuelve).
  - Acciones: `setField(field, value)` y `reset()`.
- En `RegisterPage.tsx`:
  - Leer y actualizar los campos desde `useRegisterDraft`.
  - Llamar `reset()` al completar `handleRegister` o `handleComplete` exitosamente.

### D4. Loader estándar (`SplashScreen`) durante navegación diferida (`src/app/router.tsx`)
- En la ruta raíz de `router.tsx`, montar un componente shell `RootShell` que renderiza `<Outlet />` y observa `useNavigation().state`:
  - Cuando `navigation.state === 'loading'`, muestra un overlay fijo a pantalla completa (`fixed inset-0 z-50 bg-background`) con `<SplashScreen />` para cubrir cualquier espera de descarga de chunks diferidos sin desmontar el árbol actual ni provocar parpadeos de escala.
  - Al terminar la carga (`state === 'idle'`), el overlay desaparece inmediatamente.

## Impacto en Firestore / Backend

- Ninguno. No se modifican colecciones, reglas de seguridad ni Cloud Functions.

## Mobile-First y Accesibilidad

- El botón **"Entendido, volver"** tiene altura `h-12` (48px, cómodo para el pulgar) y ancho completo (`fullWidth`), con `focusRing` provisto por `Button`.
- Los enlaces dentro del `Checkbox` de `RegisterPage` mantienen su nombre accesible (`Términos de Servicio`, `Política de Privacidad`) y no disparan navegación externa.
- `SplashScreen` ya cuenta con `role="status"` y `aria-label="Cargando"`.
