## 1. Datos

- [x] 1.1 `ShopInfo` con `location` y `openingHours` (`src/types/index.ts`); `docs/producto.md` §8 ya los describe
- [x] 1.2 `getShop()` lee y valida `location` y `openingHours` (D1) + tests
- [x] 1.3 `mapsUrl` usa coordenadas si existen (D5) + tests
- [x] 1.4 `seed-data.json` con `openingHours`; `seed-validation` valida `location` y `openingHours` si están + tests

## 2. Frontend

- [x] 2.1 `isOpenToday` y `formatOpeningHours` en hora de Bolivia (D3) + tests
- [x] 2.2 `LocationSection`: encabezado, mapa en iframe lazy (D2), datos, estado y botón "Cómo llegar en Google Maps" (D4)
- [x] 2.3 Insertar la sección en `HomePage`
- [x] 2.4 Tests de la sección: con datos, sin horario, sin datos (no se muestra), enlace a Maps

## 3. Verificación

- [x] 3.1 `npm run check` en verde
- [x] 3.2 Responsable: cargar `location` (coordenadas de Google Maps) en `seed-data.json`, `npm run seed` y `deploy:hosting`; revisar la sección contra el Figma `864-4038`
