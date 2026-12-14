# Design: modelo-firestore-y-seed

## Context

- Existen `users/{uid}` (crear-cuenta), `src/config/firestore.ts` (Firestore fuera del arranque), reglas de `users` publicadas en `prueba-435d6`.
- `firestore.rules` tiene bloques de `services` y `barbers` que dependen de un rol `admin` que no existe en el alcance.
- No hay red desde el entorno del agente hacia las APIs de Google: los scripts con Admin SDK los ejecuta el responsable.
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** modelo tipado del catálogo, lecturas eficientes para las pantallas (pocas consultas), datos de ejemplo reproducibles y una forma segura de crear barberos.

**Non-Goals:** imágenes, escritura del barbero, reservas, Cloud Functions; stores de Zustand y componentes (no aplica).

## Decisions

### D1. Colecciones

```ts
services/{serviceId} {          // id legible: "corte-completo"
  name: string
  description: string
  category: 'hair' | 'beard' | 'combo' | 'spa'
  basePrice: number             // Bs, sugerido
  baseDuration: number          // 45–60 min, sugerido
  featured: boolean             // badge "TOP"
  order: number                 // orden en la carta
  active: boolean
}

barbers/{barberId} {            // id legible: "mateo-silva"
  userId: string | null         // uid del usuario barbero (lo asigna set-barber)
  name: string
  rank: string                  // "Master Barber"
  bio: string
  specialties: string[]         // tags
  shift: 'morning' | 'afternoon'   // 09–14 / 14–21
  workDays: number[]            // 1=Lun … 6=Sáb (domingo libre)
  chairNumber: number
  rating: number                // promedio; 0 sin valoraciones
  ratingCount: number
  cutsCount: number
  active: boolean
  offerings: {                  // D2
    [serviceId]: { price: number; durationMinutes: number; active: boolean }
  }
}
```

### D2. Oferta dentro del documento del barbero (no subcolección)
Con un catálogo chico (≤ 10 servicios) y pocos barberos, guardar `offerings` como mapa permite que una sola consulta (`barbers where active == true`) traiga barberos **y** precios. Con subcolección, listar los barberos de un servicio exige una consulta de grupo de colecciones con índice propio y una lectura por barbero.
- *Contra:* el documento crece con cada servicio (irrelevante a esta escala; límite de 1 MB).
- Requiere actualizar la spec `catalogo` (delta incluida).

### D3. `catalogService` (lecturas)
- `listServices()`: `services` activos ordenados por `order`.
- `listBarbers()`: `barbers` activos.
- `barbersForService(barbers, serviceId)`: filtro en memoria de los que lo ofrecen activo, con su precio y duración.
- `priceFrom(barbers, serviceId)`: menor precio entre barberos (o `basePrice` si nadie lo ofrece → el servicio se oculta en la carta).
- `catalogFor(services, barbers)`: servicios visibles (activos y ofrecidos por al menos un barbero activo) con su precio "desde".
Funciones puras separadas de las consultas para testearlas sin Firestore.

### D4. Reglas
```
match /services/{serviceId} { allow read: if true; allow write: if false; }
match /barbers/{barberId}   { allow read: if true; allow write: if false; }
```
Las escrituras se hacen con Admin SDK (scripts), que no pasa por reglas. Cuando exista la pantalla de edición del barbero, se abrirá la escritura de `offerings` a su propio `userId`. Publicación: `npm run deploy:rules`.

### D5. Cuenta de servicio fuera del repositorio
- El responsable descarga la clave JSON (Consola de Firebase → Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada) y la guarda en `.secrets/service-account.json`.
- `.secrets/` en `.gitignore`; `.env` guarda solo la ruta: `FIREBASE_SERVICE_ACCOUNT=.secrets/service-account.json`.
- `scripts/admin.mjs` inicializa Admin SDK con esa ruta y valida que el `project_id` de la clave coincida con `VITE_FIREBASE_PROJECT_ID` (evita escribir en el proyecto equivocado cuando exista el de producción).
- La clave **nunca** se pega en el chat ni se sube al repositorio.

### D6. Seed idempotente
`scripts/seed-data.json` → validación completa (duraciones 45–60, precios > 0, servicios referenciados existen, días 1–6) **antes** de escribir. Escritura en un `batch` con `set(..., { merge: true })` por id; para barberos, **no** se sobrescriben `userId`, `rating`, `ratingCount` ni `cutsCount` si el documento ya existe. Modo `--dry-run` que muestra lo que haría.

### D7. `set-barber`
`set-barber <correo> <barberId>`: busca el usuario por correo (`getUserByEmail`), verifica que exista `barbers/{barberId}`, asigna `setCustomUserClaims(uid, { role: 'barber' })` y escribe `userId` en el barbero. El usuario debe cerrar e iniciar sesión (o esperar la renovación del token) para que la app vea el rol. `--remove` revierte (vuelve a cliente y desvincula).

### D8. Datos de ejemplo (del Figma)
Servicios: Corte Completo, Corte Express, Fade Signature (TOP), Corte Clásico a Tijera, Ritual de Barba Imperial y Spa Capilar & Exfoliación. Barberos: Mateo Silva (Fades & Navaja), Lucas Navarro (Barba & Tijera) y Damián Costa (Texturizados), con turnos mañana/tarde. Precios del Figma ajustados a duraciones de 45–60 min. Son **datos de demostración**: el catálogo real lo define la barbería editando `seed-data.json`.

## Risks / Trade-offs

- **[Clave de cuenta de servicio = acceso total al proyecto]** → Solo en `.secrets/` local, excluida de git; se recomienda revocarla al terminar y generar otra por persona.
- **[El agente no puede ejecutar los scripts]** → Se verifican con tests y `--dry-run` local; la ejecución real la hace el responsable.
- **[Cambiar a mapa `offerings`]** → Si el catálogo creciera mucho, se migraría a subcolección; hoy no aplica.

## Migration Plan

Sin datos previos en `services`/`barbers`. Orden: `npm run deploy:rules` → `npm run seed` → `npm run set-barber -- <correo> <barbero>`.
