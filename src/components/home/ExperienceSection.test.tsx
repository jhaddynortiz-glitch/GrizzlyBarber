import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExperienceSection } from './ExperienceSection';

describe('La experiencia Grizzly (experiencia-5-pilares)', () => {
  it('muestra los 5 pilares del documento con su texto, en orden', () => {
    render(<ExperienceSection />);
    const section = screen.getByRole('region', { name: /La experiencia Grizzly/ });
    const titles = within(section)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(titles).toEqual([
      'Atención personalizada',
      'Higiene y cuidado personal',
      'Música y ambientación',
      'Wi-Fi y comodidad',
      'Reserva Inmediata con Pase QR',
    ]);
    expect(within(section).getByText(/carga tu celular/)).toBeInTheDocument();
    expect(within(section).getByText(/Cada sesión comienza con una asesoría/)).toBeInTheDocument();
  });
});
