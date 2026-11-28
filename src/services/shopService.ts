/** Datos de la barbería (`business_config/shop`), con caché en memoria. Diseño: turno-confirmado D1. */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { ShopInfo } from '@/types';

/** % del barbero por defecto (caja-y-cuentas D4). */
export const DEFAULT_BARBER_SHARE = 70;

let cached: Promise<ShopInfo | null> | null = null;

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export function getShop(): Promise<ShopInfo | null> {
  cached ??= getDoc(doc(db, 'business_config', 'shop')).then(
    (snap) => {
      const data = snap.data();
      if (!data || !str(data.address)) return null;
      const share: unknown = data.barberSharePercent;
      return {
        name: str(data.name),
        address: str(data.address),
        city: str(data.city),
        barberSharePercent:
          typeof share === 'number' && share >= 1 && share <= 100 ? share : DEFAULT_BARBER_SHARE,
      };
    },
    (error: unknown) => {
      cached = null; // permite reintentar
      throw error;
    },
  );
  return cached;
}

/** Enlace de Google Maps a la dirección de la barbería. */
export function mapsUrl(shop: Pick<ShopInfo, 'address' | 'city'>): string {
  const query = [shop.address, shop.city, 'Bolivia'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Solo para tests. */
export function resetShopCache() {
  cached = null;
}
