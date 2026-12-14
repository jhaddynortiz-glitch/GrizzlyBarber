/** Datos de la barbería (`business_config/shop`), con caché en memoria. Diseño: turno-confirmado D1. */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { ShopInfo, ShopLocation, WeeklySchedule } from '@/types';

/** % del barbero por defecto (caja-y-cuentas D4). */
export const DEFAULT_BARBER_SHARE = 70;

/** Adelanto fijo por defecto en Bs (pago-qr-estatico-bnb). */
export const DEFAULT_DEPOSIT = 10;

let cached: Promise<ShopInfo | null> | null = null;

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

/** Coordenadas válidas o null (inicio-ubicacion D1). */
export function parseLocation(value: unknown): ShopLocation | null {
  const v = value as Record<string, unknown> | null | undefined;
  return v && inRange(v.lat, -90, 90) && inRange(v.lng, -180, 180)
    ? { lat: v.lat, lng: v.lng }
    : null;
}

/** Horario de atención válido o null: claves "0"…"6", horas enteras 0 ≤ inicio < fin ≤ 24. */
export function parseOpeningHours(value: unknown): WeeklySchedule | null {
  if (!value || typeof value !== 'object') return null;
  const hours: WeeklySchedule = {};
  for (const [day, h] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[0-6]$/.test(day)) continue;
    const range = h as Record<string, unknown> | null;
    if (
      range &&
      Number.isInteger(range.start) &&
      Number.isInteger(range.end) &&
      inRange(range.start, 0, 23) &&
      inRange(range.end, 1, 24) &&
      range.start < range.end
    ) {
      hours[day] = { start: range.start, end: range.end };
    } else {
      hours[day] = null;
    }
  }
  return Object.values(hours).some(Boolean) ? hours : null;
}

export function getShop(): Promise<ShopInfo | null> {
  cached ??= getDoc(doc(db, 'business_config', 'shop')).then(
    (snap) => {
      const data = snap.data();
      if (!data || !str(data.address)) return null;
      const share: unknown = data.barberSharePercent;
      const account = data.paymentAccount as Record<string, unknown> | undefined;
      const deposit: unknown = data.depositAmount;
      return {
        name: str(data.name),
        address: str(data.address),
        city: str(data.city),
        barberSharePercent:
          typeof share === 'number' && share >= 1 && share <= 100 ? share : DEFAULT_BARBER_SHARE,
        depositAmount: typeof deposit === 'number' && deposit > 0 ? deposit : DEFAULT_DEPOSIT,
        paymentAccount:
          account && str(account.qrImageUrl)
            ? {
                bank: str(account.bank),
                holder: str(account.holder),
                accountNumber: str(account.accountNumber),
                concept: str(account.concept),
                validUntil: str(account.validUntil),
                qrImageUrl: str(account.qrImageUrl),
              }
            : null,
        location: parseLocation(data.location),
        openingHours: parseOpeningHours(data.openingHours),
      };
    },
    (error: unknown) => {
      cached = null; // permite reintentar
      throw error;
    },
  );
  return cached;
}

/** Lo que busca Google Maps: las coordenadas si existen; si no, la dirección (inicio-ubicacion D5). */
function mapsQuery(shop: Pick<ShopInfo, 'address' | 'city'> & { location?: ShopLocation | null }) {
  if (shop.location) return `${shop.location.lat},${shop.location.lng}`;
  return [shop.address, shop.city, 'Bolivia'].filter(Boolean).join(', ');
}

/** Enlace de Google Maps a la barbería. */
export function mapsUrl(
  shop: Pick<ShopInfo, 'address' | 'city'> & { location?: ShopLocation | null },
): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery(shop))}`;
}

/** Zoom del mapa embebido: inicial y límites de los botones + / − (inicio-ubicacion D2). */
export const MAP_ZOOM = { initial: 17, min: 12, max: 20 } as const;

/** Mapa embebido sin clave de API (inicio-ubicacion D2). */
export function mapsEmbedUrl(
  shop: Pick<ShopInfo, 'address' | 'city'> & { location?: ShopLocation | null },
  zoom: number = MAP_ZOOM.initial,
): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(mapsQuery(shop))}&z=${zoom}&output=embed`;
}

/** Solo para tests. */
export function resetShopCache() {
  cached = null;
}
