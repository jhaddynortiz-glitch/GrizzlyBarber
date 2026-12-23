import { useEffect, useState } from 'react';
import { BOOKING_DAYS } from '@/services/availabilityService';
import { getShop } from '@/services/shopService';

/** Ventana de días reservables configurada en `business_config/shop.bookingDays` (con respaldo `BOOKING_DAYS`). */
export function useBookingDays(): number {
  const [daysCount, setDaysCount] = useState(BOOKING_DAYS);
  useEffect(() => {
    let active = true;
    getShop()
      .then((shop) => {
        if (active && shop?.bookingDays) setDaysCount(shop.bookingDays);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return daysCount;
}
