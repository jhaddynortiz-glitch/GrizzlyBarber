# Design: inicio-ubicacion

## D1 — Datos en `business_config/shop`

Dos campos opcionales nuevos:

```ts
location?: { lat: number; lng: number } | null;   // WGS84
openingHours?: WeeklySchedule | null;              // "0" (domingo) … "6"; null = cerrado
```

`openingHours` reutiliza `WeeklySchedule` / `WorkHours` (`start`/`end` en horas enteras), el mismo formato que `barbers.schedule`. `ShopInfo` suma `location` y `openingHours` (null si faltan o son inválidos). `getShop()` los valida: lat ∈ [-90, 90], lng ∈ [-180, 180], `0 ≤ start < end ≤ 24`.

El seed agrega `openingHours` (lunes a sábado 9–21, domingo cerrado, según Figma) y `location`. `seed-validation` los valida si están presentes. **Las coordenadas las fija el responsable** (copiadas de Google Maps); no se inventan. Mientras falten, todo funciona con la dirección.

## D2 — Mapa: iframe de Google Maps sin clave

Se usa `https://www.google.com/maps?q=<lat>,<lng>&z=17&output=embed` (o `q=<dirección, ciudad, Bolivia>` sin coordenadas) en un `<iframe>`:

- `loading="lazy"`, `title="Mapa de Grizzly Barber"`, `referrerPolicy="no-referrer-when-downgrade"`, alto fijo (196 px como el Figma) para no mover el layout.
- Tono oscuro con un filtro CSS (`invert` + `hue-rotate` + `grayscale` parcial) para acercarse al Figma. Se define una vez como clase utilitaria del componente, sin colores sueltos.
- Chip "Google Maps" sobre el mapa, como el Figma.
- **Zoom propio** con botones + / − (como el Figma): cambian el parámetro `z` del iframe entre 12 y 20 (inicial 17). En el celular el mapa embebido exige dos dedos y sus controles no siempre se ven, así que no se depende de ellos.

Alternativas descartadas: Maps Embed API o Static Maps (requieren clave de API, facturación y restricción por dominio), y una imagen fija (hay que mantenerla a mano y no permite zoom). El iframe sin clave no tiene costo; si Google lo limitara, D4 mantiene la sección útil.

## D3 — Abierto / cerrado y horario

`isOpenToday(hours, now)` y `formatOpeningHours(hours)` en `src/components/home/format.ts` (ya existe), puros y con tests:

- El día se calcula en **hora de Bolivia (UTC−4, sin horario de verano)**, no con la zona del dispositivo.
- "Abierto hoy" si hoy tiene horario, "Cerrado hoy" si no (U1 habla del día, no de la hora exacta).
- Resumen del horario: agrupa días consecutivos con el mismo horario → "Lun a Sáb · 09:00 – 21:00" (formato 24 h).

## D4 — Componente y carga

`LocationSection` usa `getShop()` (caché en memoria ya existente) con un hook local. Mientras carga, un bloque gris del alto de la tarjeta. Si no hay datos o falla, devuelve `null` (escenario "Sin datos"). Se ubica en `HomePage` después de la tarjeta de fidelización y antes del botón fijo.

Si el iframe no carga, la tarjeta sigue igual: el mapa es decorativo; la dirección y el botón no dependen de él.

## D5 — Enlace "Cómo llegar"

`mapsUrl(shop)` pasa a aceptar `location`: con coordenadas usa `query=<lat>,<lng>`; sin ellas, la dirección como hoy. Se abre con `target="_blank" rel="noopener noreferrer"`. Los usos actuales (pase, Mis citas, pago) no cambian de firma.

## Riesgos

- El filtro oscuro sobre el iframe es aproximado; se valida contra el Figma en la revisión visual.
- Sin coordenadas, Google puede ubicar mal una dirección con "entre calles": por eso la tarea del responsable de cargar `location`.
