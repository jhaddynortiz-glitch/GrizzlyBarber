/** Datos de la barbería (`business_config/shop`), con caché en memoria. Diseño: turno-confirmado D1. */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { LoyaltyConfig, ShopInfo, ShopLocation, WeeklySchedule } from '@/types';

/** % del barbero por defecto (caja-y-cuentas D4). */
export const DEFAULT_BARBER_SHARE = 70;

/** Adelanto fijo por defecto en Bs (pago-qr-estatico-bnb). */
export const DEFAULT_DEPOSIT = 10;

/** Minutos para pagar el QR por defecto (P3). */
export const DEFAULT_HOLD_MINUTES = 10;

/** Días de anticipación para reservar por defecto (A4). */
export const DEFAULT_BOOKING_DAYS = 10 as const;

/** Cortes requeridos para 1 servicio gratis por defecto (F3). */
export const DEFAULT_CUTS_REQUIRED = 5;

/** Días de vigencia del premio por defecto (F5). */
export const DEFAULT_REWARD_VALIDITY_DAYS = 90;

const ALLOWED_BOOKING_DAYS = new Set([5, 7, 10, 14, 30]);

let cached: Promise<ShopInfo | null> | null = null;
let cachedLoyalty: Promise<LoyaltyConfig> | null = null;

export function invalidateShopCache() {
  cached = null;
}

export function invalidateLoyaltyCache() {
  cachedLoyalty = null;
}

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
  cached ??= Promise.resolve()
    .then(() => getDoc(doc(db, 'business_config', 'shop')))
    .then(
      (snap) => {
        const data = snap.data();
        if (!data || !str(data.address)) return null;
        const share: unknown = data.barberSharePercent;
        const account = data.paymentAccount as Record<string, unknown> | undefined;
        const deposit: unknown = data.depositAmount;
        const hold: unknown = data.holdMinutes;
        const days: unknown = data.bookingDays;
        return {
          name: str(data.name),
          address: str(data.address),
          city: str(data.city),
          barberSharePercent:
            typeof share === 'number' && share >= 1 && share <= 100 ? share : DEFAULT_BARBER_SHARE,
          depositAmount: typeof deposit === 'number' && deposit > 0 ? deposit : DEFAULT_DEPOSIT,
          holdMinutes:
            typeof hold === 'number' && Number.isInteger(hold) && hold >= 5 && hold <= 60
              ? hold
              : DEFAULT_HOLD_MINUTES,
          bookingDays:
            typeof days === 'number' && ALLOWED_BOOKING_DAYS.has(days)
              ? (days as ShopInfo['bookingDays'])
              : DEFAULT_BOOKING_DAYS,
          qrVerificationMode: data.qrVerificationMode === 'auto' ? 'auto' : 'manual',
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

/** Lee `business_config/loyalty` con caché en memoria y valores por defecto. */
export function getLoyaltyConfig(): Promise<LoyaltyConfig> {
  cachedLoyalty ??= Promise.resolve()
    .then(() => getDoc(doc(db, 'business_config', 'loyalty')))
    .then(
      (snap) => {
        const data = snap.data();
        const cuts = data?.cutsRequired as unknown;
        const validity = data?.rewardValidityDays as unknown;
        return {
          cutsRequired:
            typeof cuts === 'number' && Number.isInteger(cuts) && cuts >= 1 && cuts <= 20
              ? cuts
              : DEFAULT_CUTS_REQUIRED,
          rewardValidityDays:
            typeof validity === 'number' &&
            Number.isInteger(validity) &&
            validity >= 1 &&
            validity <= 365
              ? validity
              : DEFAULT_REWARD_VALIDITY_DAYS,
        };
      },
      (error: unknown) => {
        cachedLoyalty = null;
        throw error;
      },
    );
  return cachedLoyalty;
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

/** Mapa embebido sin clave de API (inicio-ubicacion D2). */
export function mapsEmbedUrl(
  shop: Pick<ShopInfo, 'address' | 'city'> & { location?: ShopLocation | null },
): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(mapsQuery(shop))}&z=17&output=embed`;
}

/** Solo para tests. */
export function resetShopCache() {
  cached = null;
}
