/** Pantalla de carga mientras se comprueba la sesión. */
export function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Cargando"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background"
    >
      <img
        src="/logo-grizzly.svg"
        alt=""
        width={80}
        height={80}
        className="h-20 w-20 animate-pulse rounded-full shadow-[0_0_0_2px] shadow-primary/40"
      />
      <span className="font-display text-sm font-semibold uppercase tracking-[0.1em] text-primary">
        Grizzly Barber
      </span>
    </div>
  );
}
