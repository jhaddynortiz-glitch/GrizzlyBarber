/**
 * Lectura y guardado de configuración del negocio (`business_config/shop` y `business_config/loyalty`).
 * La validación y escritura corren en `updateBusinessConfig`; las imágenes del QR BNB van a Storage.
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { functions } from '@/config/functions';
import { storage } from '@/config/storage';
import {
  DEFAULT_BARBER_SHARE,
  DEFAULT_BOOKING_DAYS,
  DEFAULT_CUTS_REQUIRED,
  DEFAULT_DEPOSIT,
  DEFAULT_HOLD_MINUTES,
  DEFAULT_REWARD_VALIDITY_DAYS,
  getLoyaltyConfig,
  getShop,
  invalidateLoyaltyCache,
  invalidateShopCache,
} from '@/services/shopService';
import type { LoyaltyConfig, ShopInfo } from '@/types';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const USER_ERROR_CODES = new Set([
  'functions/invalid-argument',
  'functions/failed-precondition',
  'functions/permission-denied',
  'functions/not-found',
  'functions/unauthenticated',
]);

function callableError(error: unknown, fallback: string): Error {
  if (error instanceof FirebaseError && USER_ERROR_CODES.has(error.code)) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

export interface BusinessConfigPayload {
  shop: Omit<ShopInfo, 'paymentAccount'> & {
    paymentAccount: {
      bank: string;
      holder: string;
      accountNumber: string;
      concept: string;
      validUntil: string;
      qrImageUrl: string;
    };
  };
  loyalty: LoyaltyConfig;
}

export const DEFAULT_BUSINESS_CONFIG: BusinessConfigPayload = {
  shop: {
    name: 'Grizzly Barber',
    address: 'Av. Brasil 1240, Miraflores',
    city: 'La Paz',
    barberSharePercent: DEFAULT_BARBER_SHARE,
    depositAmount: DEFAULT_DEPOSIT,
    holdMinutes: DEFAULT_HOLD_MINUTES,
    bookingDays: DEFAULT_BOOKING_DAYS,
    qrVerificationMode: 'manual',
    paymentAccount: {
      bank: 'BNB',
      holder: '',
      accountNumber: '',
      concept: 'Adelanto turno Grizzly Barber',
      validUntil: '',
      qrImageUrl: '',
    },
    location: null,
    openingHours: null,
  },
  loyalty: {
    cutsRequired: DEFAULT_CUTS_REQUIRED,
    rewardValidityDays: DEFAULT_REWARD_VALIDITY_DAYS,
  },
};

export async function loadBusinessConfig(): Promise<BusinessConfigPayload> {
  invalidateShopCache();
  invalidateLoyaltyCache();
  const [shop, loyalty] = await Promise.all([getShop(), getLoyaltyConfig()]);
  if (!shop) return { ...DEFAULT_BUSINESS_CONFIG, loyalty };
  return {
    shop: {
      name: shop.name || DEFAULT_BUSINESS_CONFIG.shop.name,
      address: shop.address || DEFAULT_BUSINESS_CONFIG.shop.address,
      city: shop.city || DEFAULT_BUSINESS_CONFIG.shop.city,
      barberSharePercent: shop.barberSharePercent,
      depositAmount: shop.depositAmount,
      holdMinutes: shop.holdMinutes,
      bookingDays: shop.bookingDays,
      qrVerificationMode: shop.qrVerificationMode,
      paymentAccount: shop.paymentAccount ?? DEFAULT_BUSINESS_CONFIG.shop.paymentAccount,
      location: shop.location,
      openingHours: shop.openingHours,
    },
    loyalty,
  };
}

/** Sube la imagen del QR estático del BNB a Storage (`/config/qr-bnb/...`) y devuelve su URL pública. */
export async function uploadQrBnbImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('El QR del BNB debe ser una imagen.');
  }
  if (file.size >= MAX_IMAGE_BYTES) {
    throw new Error('La imagen pesa 5 MB o más. Elige una más liviana.');
  }
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileRef = ref(storage, `config/qr-bnb/${Date.now()}-${cleanName}`);
  await uploadBytes(fileRef, file, { contentType: file.type });
  return getDownloadURL(fileRef);
}

/** Guarda `business_config/shop` y `business_config/loyalty` mediante Cloud Function (solo admin). */
export async function saveBusinessConfig(
  payload: BusinessConfigPayload,
): Promise<BusinessConfigPayload> {
  const call = httpsCallable<BusinessConfigPayload, BusinessConfigPayload>(
    functions,
    'updateBusinessConfig',
  );
  try {
    const res = await call(payload);
    invalidateShopCache();
    invalidateLoyaltyCache();
    return res.data;
  } catch (error) {
    throw callableError(error, 'No pudimos guardar la configuración del negocio.');
  }
}
