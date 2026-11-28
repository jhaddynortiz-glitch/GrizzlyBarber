/** "1. Cinematic Hero" (Figma 438:15709). */
export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative -mx-5 -mt-6 h-[526px] overflow-hidden"
    >
      <img
        src="/images/hero.jpg"
        alt="Barbero de Grizzly Barber haciendo un corte con tijera"
        width={863}
        height={1099}
        className="absolute inset-0 h-full w-full object-cover object-top"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,transparent_0%,rgb(0_0_0/0.4)_56%,#131313_80%)]"
      />
      <div className="absolute inset-x-5 bottom-5 flex flex-col gap-3">
        <h1
          id="hero-title"
          className="font-display text-[30px] font-bold uppercase leading-9 tracking-[-0.023em] text-on-surface"
        >
          El arte del corte
          <span className="block text-primary">Tradicional &amp; Moderno</span>
        </h1>
        <p className="text-xs leading-[19.5px] text-on-surface-variant">
          Artesanía capilar de precisión, navaja caliente y coctelería premium en un santuario
          masculino contemporáneo.
        </p>
      </div>
    </section>
  );
}
