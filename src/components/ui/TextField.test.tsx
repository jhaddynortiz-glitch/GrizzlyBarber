import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PasswordField, PhoneField, TextField } from './TextField';

describe('TextField', () => {
  it('asocia la etiqueta al input', () => {
    render(<TextField label="Nombre completo" placeholder="Ej. Carlos Montenegro" />);
    expect(screen.getByLabelText('Nombre completo')).toHaveAttribute(
      'placeholder',
      'Ej. Carlos Montenegro',
    );
  });

  it('muestra el error asociado y marca el campo como inválido', () => {
    render(
      <TextField label="Correo" error="Ingresa un correo válido" hint="Te enviaremos avisos" />,
    );
    const input = screen.getByLabelText('Correo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Ingresa un correo válido');
    expect(screen.queryByText('Te enviaremos avisos')).not.toBeInTheDocument();
  });

  it('muestra la ayuda cuando no hay error y la etiqueta Opcional', () => {
    render(<TextField label="Correo" hint="Mínimo 8 caracteres" optional />);
    expect(screen.getByLabelText('Correo')).toHaveAccessibleDescription('Mínimo 8 caracteres');
    expect(screen.getByText('Opcional')).toBeInTheDocument();
  });
});

describe('TextField: etiqueta', () => {
  it('muestra contenido junto a la etiqueta y el estilo normal', () => {
    render(
      <TextField
        label="Contraseña"
        labelStyle="normal"
        labelAside={<a href="#olvide">¿Olvidaste tu clave?</a>}
      />,
    );
    expect(screen.getByRole('link', { name: '¿Olvidaste tu clave?' })).toBeInTheDocument();
    expect(screen.getByText('Contraseña')).not.toHaveClass('uppercase');
  });
});

describe('PasswordField', () => {
  it('muestra y oculta la contraseña', async () => {
    render(<PasswordField label="Contraseña" />);
    const input = screen.getByLabelText('Contraseña');
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(input).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(input).toHaveAttribute('type', 'password');
  });
});

describe('PhoneField', () => {
  it('muestra el prefijo +591 y limita a 8 dígitos', () => {
    render(<PhoneField label="Número de celular" />);
    expect(screen.getByText('BO +591')).toBeInTheDocument();
    const input = screen.getByLabelText('Número de celular');
    expect(input).toHaveAttribute('type', 'tel');
    expect(input).toHaveAttribute('maxLength', '8');
  });
});
