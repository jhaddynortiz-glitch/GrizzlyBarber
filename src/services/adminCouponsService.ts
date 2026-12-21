/**
 * CRUD de cupones desde Negocio › Cupones (admin/spec.md, AD2, AD4, AD10).
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import type { AdminCoupon, CouponType } from '@/types';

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

export interface SaveAdminCouponInput {
  code: string;
  type: CouponType;
  label: string;
  discountBs?: number;
  perk?: string;
  price?: number;
  serviceIds: string[];
  barberIds: string[];
  validDays: number[];
  validHours: string[];
  maxUses: number | null;
  maxUsesPerClient: number;
  validFrom: string;
  validUntil: string;
  active: boolean;
}

export async function listAdminCoupons(): Promise<AdminCoupon[]> {
  try {
    const call = httpsCallable<undefined, AdminCoupon[]>(functions, 'listAdminCoupons');
    return (await call(undefined)).data;
  } catch (error) {
    throw callableError(error, 'No pudimos cargar los cupones.');
  }
}

export async function saveAdminCoupon(input: SaveAdminCouponInput): Promise<{ code: string }> {
  try {
    const call = httpsCallable<SaveAdminCouponInput, { code: string }>(
      functions,
      'saveAdminCoupon',
    );
    return (await call(input)).data;
  } catch (error) {
    throw callableError(error, 'No pudimos guardar el cupón.');
  }
}

export async function toggleAdminCoupon(code: string, active: boolean): Promise<void> {
  try {
    await httpsCallable<{ code: string; active: boolean }, { code: string; active: boolean }>(
      functions,
      'toggleAdminCoupon',
    )({ code, active });
  } catch (error) {
    throw callableError(error, 'No pudimos cambiar el estado del cupón.');
  }
}
