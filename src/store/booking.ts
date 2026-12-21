/**
 * Reserva en curso (servicio, barbero, día y hora). Sobrevive a la recarga en la misma pestaña.
 * Diseño: openspec/changes/reservar-servicio/design.md D2.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AppliedCoupon } from '@/types';

export interface BookingSelection {
  serviceId: string | null;
  barberId: string | null;
  /** "YYYY-MM-DD" */
  date: string | null;
  /** Bloque de 1 hora: "10:00" */
  startTime: string | null;
  /** El barbero vino del Inicio ("Elegir"): el paso 1 muestra solo sus servicios. */
  barberLocked: boolean;
  /** Cita creada en el paso 4 (pendiente de pago), para retomarla al recargar. */
  appointmentId: string | null;
  /** Cupón validado en el paso 3 (cupones-y-promociones D5). */
  coupon: AppliedCoupon | null;
}

interface BookingState extends BookingSelection {
  /** Elige servicio. `barberOffersIt` indica si el barbero ya elegido ofrece el nuevo servicio. */
  selectService: (serviceId: string, barberOffersIt: boolean) => void;
  selectBarber: (barberId: string, options?: { locked?: boolean }) => void;
  /** Quita el filtro por barbero; lo conserva solo si ofrece el servicio elegido. */
  clearBarberFilter: (keepBarber: boolean) => void;
  selectSlot: (date: string, startTime: string) => void;
  clearSlot: () => void;
  setAppointment: (appointmentId: string | null) => void;
  /** Aplica (o quita con `null`) un cupón ya validado; descarta la cita pendiente. */
  setCoupon: (coupon: AppliedCoupon | null) => void;
  /** Reserva confirmada: se limpia la reserva en curso. */
  completeBooking: () => void;
  reset: () => void;
}

export const EMPTY_BOOKING: BookingSelection = {
  serviceId: null,
  barberId: null,
  date: null,
  startTime: null,
  barberLocked: false,
  appointmentId: null,
  coupon: null,
};

export const useBooking = create<BookingState>()(
  persist(
    (set) => ({
      ...EMPTY_BOOKING,
      selectService: (serviceId, barberOffersIt) =>
        set((state) => {
          if (state.serviceId === serviceId) return {};
          const keepsCoupon =
            !state.coupon?.serviceIds?.length || state.coupon.serviceIds.includes(serviceId);
          return {
            serviceId,
            date: null,
            startTime: null,
            appointmentId: null,
            coupon: keepsCoupon ? state.coupon : null,
            ...(barberOffersIt ? {} : { barberId: null, barberLocked: false }),
          };
        }),
      selectBarber: (barberId, options) =>
        set((state) => ({
          barberId,
          barberLocked: options?.locked ?? state.barberLocked,
          ...(state.barberId === barberId
            ? {}
            : { date: null, startTime: null, appointmentId: null }),
        })),
      clearBarberFilter: (keepBarber) =>
        set((state) => ({
          barberLocked: false,
          ...(keepBarber
            ? {}
            : { barberId: null, date: null, startTime: state.barberId ? null : state.startTime }),
        })),
      selectSlot: (date, startTime) =>
        set((state) =>
          state.date === date && state.startTime === startTime
            ? {}
            : { date, startTime, appointmentId: null },
        ),
      clearSlot: () => set({ date: null, startTime: null, appointmentId: null }),
      setAppointment: (appointmentId) => set({ appointmentId }),
      setCoupon: (coupon) => set({ coupon, appointmentId: null }),
      completeBooking: () => set(EMPTY_BOOKING),
      reset: () => set(EMPTY_BOOKING),
    }),
    {
      name: 'grizzly-booking',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({
        serviceId,
        barberId,
        date,
        startTime,
        barberLocked,
        appointmentId,
        coupon,
      }) => ({
        serviceId,
        barberId,
        date,
        startTime,
        barberLocked,
        appointmentId,
        coupon,
      }),
    },
  ),
);
