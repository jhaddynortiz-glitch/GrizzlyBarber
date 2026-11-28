import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';
import { Toggle } from './Toggle';

describe('Checkbox', () => {
  it('cambia de estado con clic en la etiqueta y con la barra espaciadora', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Recordarme en este equipo" onCheckedChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Recordarme en este equipo' });
    await userEvent.click(screen.getByText('Recordarme en este equipo'));
    expect(box).toBeChecked();
    box.focus();
    await userEvent.keyboard(' ');
    expect(box).not.toBeChecked();
    expect(onChange).toHaveBeenNthCalledWith(1, true);
    expect(onChange).toHaveBeenNthCalledWith(2, false);
  });
});

describe('Checkbox con error', () => {
  it('muestra el error asociado a la casilla', () => {
    render(<Checkbox label="Acepto los términos" error="Debes aceptar los términos" />);
    const box = screen.getByRole('checkbox', { name: 'Acepto los términos' });
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription('Debes aceptar los términos');
  });
});

describe('Toggle', () => {
  it('es un interruptor accesible con nombre y descripción', async () => {
    const onChange = vi.fn();
    render(
      <Toggle
        label="Notificación Push"
        description="2 horas antes del turno"
        onCheckedChange={onChange}
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Notificación Push' });
    expect(toggle).toHaveAccessibleDescription('2 horas antes del turno');
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
