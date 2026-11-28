import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('renderiza su contenido como un botón accesible de tipo button', () => {
    render(<Button>Continuar</Button>);
    const button = screen.getByRole('button', { name: 'Continuar' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('bg-primary');
  });

  it.each([
    ['gradient', 'bg-gradient-to-r'],
    ['secondary', 'bg-surface-high'],
    ['tonal', 'text-primary'],
  ] as const)('aplica la variante %s', (variant, expected) => {
    render(<Button variant={variant}>Acción</Button>);
    expect(screen.getByRole('button')).toHaveClass(expected);
  });

  it('aplica el tamaño lg y el ancho completo', () => {
    render(
      <Button size="lg" fullWidth>
        Crear mi cuenta
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveClass('h-12', 'w-full');
  });

  it('dispara onClick al hacer clic o con el teclado', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Agendar</Button>);
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it.each([{ disabled: true }, { loading: true }])('no ejecuta la acción con %o', async (props) => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} {...props}>
        Agendar
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('marca el estado de carga para lectores de pantalla', () => {
    render(<Button loading>Ingresar</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });
});
