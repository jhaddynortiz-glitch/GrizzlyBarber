import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { FilterPills } from './FilterPills';
import { SegmentedTabs } from './SegmentedTabs';

const tabs = [
  { value: 'proximas', label: 'Próximas' },
  { value: 'completadas', label: 'Completadas' },
  { value: 'canceladas', label: 'Canceladas' },
];

describe('SegmentedTabs', () => {
  it('muestra la primera pestaña activa y cambia con clic y con flechas', async () => {
    render(
      <SegmentedTabs options={tabs} label="Mis citas">
        <SegmentedTabs.Panel value="proximas">Lista de próximas</SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="completadas">Lista de completadas</SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="canceladas">Lista de canceladas</SegmentedTabs.Panel>
      </SegmentedTabs>,
    );
    expect(screen.getByRole('tablist', { name: 'Mis citas' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Próximas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Lista de próximas');

    await userEvent.click(screen.getByRole('tab', { name: 'Completadas' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Lista de completadas');

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Canceladas' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});

describe('FilterPills', () => {
  function Agenda() {
    const [value, setValue] = useState('todos');
    return (
      <FilterPills
        label="Filtrar citas"
        value={value}
        onValueChange={setValue}
        options={[
          { value: 'todos', label: 'Todos', count: 8 },
          { value: 'pendientes', label: 'Pendientes', count: 3 },
        ]}
      />
    );
  }

  it('muestra el contador y marca el filtro activo', async () => {
    render(<Agenda />);
    const todos = screen.getByRole('button', { name: 'Todos (8)' });
    const pendientes = screen.getByRole('button', { name: 'Pendientes (3)' });
    expect(todos).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(pendientes);
    expect(pendientes).toHaveAttribute('aria-pressed', 'true');
    expect(pendientes).toHaveClass('bg-primary');
    expect(todos).toHaveAttribute('aria-pressed', 'false');
  });
});
