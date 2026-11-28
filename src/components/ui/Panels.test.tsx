import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { StepProgress } from './StepProgress';

describe('StepProgress', () => {
  it('indica el paso actual en texto y para lectores de pantalla', () => {
    render(<StepProgress current={2} />);
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Progreso de la reserva' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
  });
});

describe('BottomSheet', () => {
  function Demo() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Cancelar cita</Button>
        <BottomSheet
          open={open}
          onOpenChange={setOpen}
          title="¿Quieres cancelar?"
          description="Con más de 2 horas de anticipación se devuelve tu adelanto."
        >
          <Button>Confirmar</Button>
        </BottomSheet>
      </>
    );
  }

  it('se abre como diálogo modal con título y foco dentro', async () => {
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar cita' }));
    const dialog = screen.getByRole('dialog', { name: '¿Quieres cancelar?' });
    expect(dialog).toHaveAccessibleDescription(
      'Con más de 2 horas de anticipación se devuelve tu adelanto.',
    );
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it('se cierra con Escape y con el botón Cerrar', async () => {
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar cita' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar cita' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
