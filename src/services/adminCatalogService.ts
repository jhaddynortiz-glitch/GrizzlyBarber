/**
 * Escrituras del catálogo base desde el panel de administración (catalogo-base D1–D2).
 * Validación de reglas y registro en adminLog corren en Cloud Functions; las fotos en Storage.
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import type { ServiceCategory } from '@/types';
import { invalidateCatalog } from './catalogService';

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

export interface SaveCatalogServiceInput {
  serviceId?: string;
  name: string;
  category: ServiceCategory;
  description: string;
  basePrice: number;
  baseDuration: number;
  includes: string[];
  featured: boolean;
  imageUrl?: string;
}

/** Sube la portada del servicio a Firebase Storage (`services/{key}/...`) y devuelve su URL pública. */
export async function uploadServiceImage(serviceKey: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('La foto del servicio debe ser una imagen.');
  }
  if (file.size >= MAX_IMAGE_BYTES) {
    throw new Error('La foto pesa 5 MB o más. Elige una imagen más liviana.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-40) || 'cover.jpg';
  const path = `services/${serviceKey}/${Date.now()}-${safeName}`;
  try {
    const [{ ref, uploadBytes, getDownloadURL }, { storage }] = await Promise.all([
      import('firebase/storage'),
      import('@/config/storage'),
    ]);
    const fileRef = ref(storage, path);
    await uploadBytes(fileRef, file, { contentType: file.type });
    return await getDownloadURL(fileRef);
  } catch {
    throw new Error('No pudimos subir la foto del servicio. Intenta de nuevo.');
  }
}

/** Crea o edita un servicio base vía Cloud Function `saveCatalogService`. */
export async function saveCatalogService(
  input: SaveCatalogServiceInput,
): Promise<{ serviceId: string; created: boolean }> {
  try {
    const call = httpsCallable<SaveCatalogServiceInput, { serviceId: string; created: boolean }>(
      functions,
      'saveCatalogService',
    );
    const { data } = await call(input);
    invalidateCatalog();
    return data;
  } catch (error) {
    throw callableError(error, 'No pudimos guardar el servicio. Intenta de nuevo.');
  }
}

/** Activa o desactiva un servicio base vía Cloud Function `toggleCatalogService`. */
export async function toggleCatalogService(
  serviceId: string,
  active: boolean,
): Promise<{ serviceId: string; active: boolean }> {
  try {
    const call = httpsCallable<
      { serviceId: string; active: boolean },
      { serviceId: string; active: boolean }
    >(functions, 'toggleCatalogService');
    const { data } = await call({ serviceId, active });
    invalidateCatalog();
    return data;
  } catch (error) {
    throw callableError(error, 'No pudimos actualizar el estado del servicio. Intenta de nuevo.');
  }
}

/** Elimina permanentemente un servicio sin citas vía Cloud Function `deleteCatalogService`. */
export async function deleteCatalogService(serviceId: string): Promise<{ serviceId: string }> {
  try {
    const call = httpsCallable<{ serviceId: string }, { serviceId: string }>(
      functions,
      'deleteCatalogService',
    );
    const { data } = await call({ serviceId });
    invalidateCatalog();
    return data;
  } catch (error) {
    throw callableError(error, 'No pudimos eliminar el servicio. Intenta de nuevo.');
  }
}
