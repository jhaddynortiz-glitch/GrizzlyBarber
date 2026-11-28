import { Navigate, useLocation } from 'react-router-dom';

/** `/reservar` → paso 1, conservando `?servicio=` / `?barbero=` del Inicio (reservar-servicio D1). */
export default function BookingPage() {
  const { search } = useLocation();
  return <Navigate to={`/reservar/servicio${search}`} replace />;
}
