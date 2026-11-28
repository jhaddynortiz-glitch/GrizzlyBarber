import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Badge, Chip, Tag } from './Badge';

describe('Badge', () => {
  it.each([
    ['pending', 'bg-primary'],
    ['completed', 'bg-primary-muted'],
    ['cancelled', 'text-error'],
    ['featured', 'text-tertiary'],
  ] as const)('aplica la variante %s', (variant, expected) => {
    render(<Badge variant={variant}>Estado</Badge>);
    expect(screen.getByText('Estado')).toHaveClass(expected);
  });
});

describe('Tag', () => {
  it('renderiza la especialidad', () => {
    render(<Tag>Taper Fade</Tag>);
    expect(screen.getByText('Taper Fade')).toHaveClass('bg-surface-high');
  });
});

describe('Chip', () => {
  function Motivo() {
    const [selected, setSelected] = useState(false);
    return (
      <Chip selected={selected} onSelectedChange={setSelected}>
        Imprevisto personal
      </Chip>
    );
  }

  it('alterna la selección y la expone con aria-pressed', async () => {
    render(<Motivo />);
    const chip = screen.getByRole('button', { name: 'Imprevisto personal' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(chip).toHaveClass('border-primary');
  });
});
