import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Barber, ServiceItem } from '@/types';

const api = vi.hoisted(() => ({
  listAllServices: vi.fn(),
  listBarbers: vi.fn(),
  saveCatalogService: vi.fn(),
  toggleCatalogService: vi.fn(),
  deleteCatalogService: vi.fn(),
  uploadServiceImage: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listAllServices: api.listAllServices,
  listBarbers: api.listBarbers,
}));

vi.mock('@/services/adminCatalogService', () => ({
  saveCatalogService: api.saveCatalogService,
  toggleCatalogService: api.toggleCatalogService,
  deleteCatalogService: api.deleteCatalogService,
  uploadServiceImage: api.uploadServiceImage,
}));

vi.mock('@/services/authService', () => ({
  signOut: api.signOut,
}));

vi.mock('@/store/session', () => ({
  useSession: (selector: (state: { role: 'client'; profile: null }) => unknown) =>
    selector({ role: 'client', profile: null }),
}));

const { default: AdminBusinessPage } = await import('./AdminBusinessPage');

const servicesFixture: ServiceItem[] = [
  {
    id: 'gold',
    name: 'Gold Experience',
    description: 'Corte clásico o moderno + Perfilado',
    category: 'combo',
    basePrice: 50,
    baseDuration: 60,
    includes: ['Asesoramiento personalizado', 'Black Mask'],
    featured: true,
    order: 1,
    active: true,
    imageUrl: 'https://example.com/gold.jpg',
  },
  {
    id: 'kids',
    name: 'Kids Session',
    description: 'Corte infantil con secado',
    category: 'hair',
    basePrice: 40,
    baseDuration: 30,
    featured: false,
    order: 2,
    active: false,
  },
];

const barbersFixture: Barber[] = [
  {
    id: 'mateo',
    userId: null,
    name: 'Mateo Silva',
    rank: 'Master Barber',
    bio: '',
    specialties: [],
    shift: 'afternoon',
    workDays: [1, 2, 3, 4, 5, 6],
    chairNumber: 1,
    rating: 4.9,
    ratingCount: 10,
    cutsCount: 50,
    active: true,
    offerings: {
      gold: { price: 50, durationMinutes: 60, active: true },
      kids: { price: 40, durationMinutes: 30, active: false },
    },
  },
  {
    id: 'lucas',
    userId: null,
    name: 'Lucas Navarro',
    rank: 'Senior Barber',
    bio: '',
    specialties: [],
    shift: 'morning',
    workDays: [1, 2, 3, 4, 5],
    chairNumber: 2,
    rating: 4.8,
    ratingCount: 8,
    cutsCount: 30,
    active: true,
    offerings: {
      gold: { price: 55, durationMinutes: 60, active: true },
    },
  },
];

function renderPage(initialPath = '/admin/negocio') {
  const router = createMemoryRouter([{ path: '/admin/negocio', element: <AdminBusinessPage /> }], {
    initialEntries: [initialPath],
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listAllServices.mockResolvedValue(servicesFixture);
  api.listBarbers.mockResolvedValue(barbersFixture);
  api.saveCatalogService.mockResolvedValue({ serviceId: 'nuevo-servicio', created: true });
  api.toggleCatalogService.mockResolvedValue({ serviceId: 'gold', active: false });
  api.deleteCatalogService.mockResolvedValue({ serviceId: 'kids' });
  api.uploadServiceImage.mockResolvedValue('https://storage.googleapis.com/demo/nuevo.jpg');
});

describe('AdminBusinessPage', () => {
  it('muestra la pestaña Servicios activa con CATÁLOGO BASE (N), conteo de barberos, TOP e inactivos', async () => {
    renderPage();
    expect(await screen.findByText('CATÁLOGO BASE (2)')).toBeInTheDocument();

    const goldItem = screen.getByRole('heading', { name: 'Gold Experience' }).closest('li')!;
    expect(within(goldItem).getByText('50 Bs')).toBeInTheDocument();
    expect(within(goldItem).getByText('TOP')).toBeInTheDocument();
    expect(within(goldItem).getByText('60 min · 2 barberos')).toBeInTheDocument();

    const kidsItem = screen.getByRole('heading', { name: 'Kids Session' }).closest('li')!;
    expect(within(kidsItem).getByText('Inactivo')).toBeInTheDocument();
    expect(within(kidsItem).getByText('30 min · 0 barberos')).toBeInTheDocument();
  });

  it('crea un servicio nuevo subiendo foto, categoría, incluye y badge TOP', async () => {
    renderPage();
    await screen.findByText('CATÁLOGO BASE (2)');

    await userEvent.click(screen.getByRole('button', { name: /Servicio/ }));
    expect(screen.getByRole('heading', { name: 'Configurar servicio' })).toBeInTheDocument();

    const file = new File(['img'], 'barba.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText('Archivo de foto del servicio'), file);

    await userEvent.type(screen.getByLabelText(/Nombre del servicio/), 'Barba Imperial');
    await userEvent.click(screen.getByRole('button', { name: 'Barba' }));
    await userEvent.type(
      screen.getByLabelText(/Descripción corta/),
      'Perfilado tradicional con vapor de ozono.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Aumentar precio base' }));
    await userEvent.click(screen.getByRole('button', { name: '+ Añadir' }));
    await userEvent.type(screen.getByLabelText('Ítem incluido 1'), 'Toalla caliente');
    await userEvent.click(screen.getByRole('switch', { name: /Destacar con badge TOP/ }));

    await userEvent.click(screen.getByRole('button', { name: 'Guardar servicio' }));

    expect(api.uploadServiceImage).toHaveBeenCalledWith(expect.stringMatching(/^draft-/), file);
    expect(api.saveCatalogService).toHaveBeenCalledWith({
      name: 'Barba Imperial',
      category: 'beard',
      description: 'Perfilado tradicional con vapor de ozono.',
      basePrice: 55,
      baseDuration: 60,
      includes: ['Toalla caliente'],
      featured: true,
      imageUrl: 'https://storage.googleapis.com/demo/nuevo.jpg',
    });
  });

  it('permite editar un servicio existente y muestra errores del servidor sin cerrar la hoja', async () => {
    api.saveCatalogService.mockRejectedValueOnce(
      new Error('Ya existe un servicio con ese nombre.'),
    );
    renderPage();
    await screen.findByText('CATÁLOGO BASE (2)');

    await userEvent.click(screen.getByRole('button', { name: 'Editar Gold Experience' }));
    expect(screen.getByDisplayValue('Gold Experience')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Asesoramiento personalizado')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Quitar ítem 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar servicio' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un servicio con ese nombre.',
    );
    expect(screen.getByRole('heading', { name: 'Configurar servicio' })).toBeInTheDocument();
  });

  it('activa y desactiva un servicio desde su interruptor circular', async () => {
    renderPage();
    await screen.findByText('CATÁLOGO BASE (2)');

    const toggle = screen.getByRole('button', { name: 'Desactivar Gold Experience' });
    await userEvent.click(toggle);

    expect(api.toggleCatalogService).toHaveBeenCalledWith('gold', false);
    expect(
      await screen.findByRole('button', { name: 'Activar Gold Experience' }),
    ).toBeInTheDocument();
  });

  it('muestra Eliminar servicio solo al editar, exige confirmación y recarga al borrar', async () => {
    renderPage();
    await screen.findByText('CATÁLOGO BASE (2)');

    await userEvent.click(screen.getByRole('button', { name: /Servicio/ }));
    expect(screen.queryByRole('button', { name: 'Eliminar servicio' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    api.listAllServices.mockResolvedValueOnce([servicesFixture[0]]);
    await userEvent.click(screen.getByRole('button', { name: 'Editar Kids Session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar servicio' }));
    expect(
      screen.getByText(/Solo se puede borrar si no tiene citas registradas/),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
    expect(api.deleteCatalogService).toHaveBeenCalledWith('kids');
    expect(await screen.findByText('CATÁLOGO BASE (1)')).toBeInTheDocument();
  });

  it('muestra el error del servidor y mantiene la hoja abierta si el servicio tiene citas', async () => {
    api.deleteCatalogService.mockRejectedValueOnce(
      new Error('No se puede eliminar este servicio porque ya tiene citas registradas.'),
    );
    renderPage();
    await screen.findByText('CATÁLOGO BASE (2)');

    await userEvent.click(screen.getByRole('button', { name: 'Editar Gold Experience' }));
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar servicio' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se puede eliminar este servicio porque ya tiene citas registradas.',
    );
    expect(screen.getByRole('heading', { name: 'Configurar servicio' })).toBeInTheDocument();
  });
});
