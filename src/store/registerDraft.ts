/**
 * Borrador en memoria del formulario de Crear Cuenta.
 * Permite consultar /terminos o /privacidad dentro de la SPA sin perder lo escrito
 * y sin persistir contraseñas en storage del navegador (correcciones-navegacion-y-ui-terminos-privacidad D3).
 */
import { create } from 'zustand';
import { DEFAULT_COUNTRY, type CountryCode } from '@/lib/phone';

export interface RegisterDraftFields {
  name: string;
  /** Número nacional (solo dígitos) del país `phoneCountry`. */
  phone: string;
  phoneCountry: CountryCode;
  email: string;
  password: string;
  terms: boolean;
}

interface RegisterDraftState extends RegisterDraftFields {
  setField: <K extends keyof RegisterDraftFields>(field: K, value: RegisterDraftFields[K]) => void;
  reset: () => void;
}

const INITIAL: RegisterDraftFields = {
  name: '',
  phone: '',
  phoneCountry: DEFAULT_COUNTRY,
  email: '',
  password: '',
  terms: false,
};

export const useRegisterDraft = create<RegisterDraftState>()((set) => ({
  ...INITIAL,
  setField: (field, value) => set({ [field]: value } as Pick<RegisterDraftFields, typeof field>),
  reset: () => set(INITIAL),
}));
