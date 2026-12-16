import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { CountryCode } from '@/lib/phone';
import { PhoneField } from './PhoneField';

function Controlled() {
  const [country, setCountry] = useState<CountryCode>('BO');
  return (
    <>
      <PhoneField label="Número de celular" country={country} onCountryChange={setCountry} />
      <output>{country}</output>
    </>
  );
}

describe('PhoneField', () => {
  it('trae Bolivia +591 por defecto y limita a 8 dígitos', () => {
    render(<PhoneField label="Número de celular" />);
    expect(screen.getByRole('button', { name: /País: Bolivia \+591/ })).toHaveTextContent(
      'BO +591',
    );
    const input = screen.getByLabelText('Número de celular');
    expect(input).toHaveAttribute('type', 'tel');
    expect(input).toHaveAttribute('maxLength', '8');
  });

  it('busca y elige otro país', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByRole('button', { name: /País: Bolivia/ }));
    const list = screen.getByRole('list', { name: 'Países' });
    expect(within(list).getAllByRole('button')[0]).toHaveTextContent('Bolivia');

    await userEvent.type(screen.getByLabelText('Buscar país'), 'españa');
    await userEvent.click(within(list).getByRole('button', { name: /España/ }));

    expect(screen.getByRole('status')).toHaveTextContent('ES');
    expect(screen.queryByRole('list', { name: 'Países' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /País: España \+34/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Número de celular')).toHaveAttribute('maxLength', '15');
  });

  it('busca por código de llamada y avisa si no hay resultados', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByRole('button', { name: /País: Bolivia/ }));
    await userEvent.type(screen.getByLabelText('Buscar país'), '+54');
    const list = screen.getByRole('list', { name: 'Países' });
    expect(within(list).getAllByRole('button')).toHaveLength(1);
    expect(within(list).getByRole('button')).toHaveTextContent('Argentina');

    await userEvent.clear(screen.getByLabelText('Buscar país'));
    await userEvent.type(screen.getByLabelText('Buscar país'), 'zzz');
    expect(screen.getByText('No encontramos ese país.')).toBeInTheDocument();
  });
});
