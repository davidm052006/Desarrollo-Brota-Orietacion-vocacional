// Explorador de carreras (Profesiones): una tarjeta por carrera (observación 2
// de la evaluación del 25 nov), búsqueda con espera, filtros por área y
// modalidad, "cargar más", panel con las instituciones de cada carrera,
// detalle y comparador de hasta 3 programas. programasService es un stub.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../components/Layout/DashboardLayout', () => ({ default: ({ children }) => <main>{children}</main> }));

const api = vi.hoisted(() => ({
  obtenerCarreras: vi.fn(),
  obtenerOpcionesCarrera: vi.fn(),
  obtenerEstadisticas: vi.fn(),
}));
vi.mock('../../services/programasService', () => api);

import Profesiones from './Profesiones';

const carrera = (n, extra = {}) => ({
  clave: `carrera ${n}`, nombre: `Carrera ${n}`, area_academica: 'tecnologia',
  total_instituciones: 3, total_programas: 3, total_ciudades: 2,
  modalidades: ['Presencial'], tipos: ['Tecnólogo'], costo_minimo: 0, ...extra,
});

const inst = (nombre, ciudad) => ({
  nombre, ciudad, tipo: 'Pública', telefono: '6025550000', email: `info@${nombre.toLowerCase()}.edu.co`, sitio_web: 'https://sena.edu.co',
});
const opcion = (id, institucion, extra = {}) => ({
  id, nombre: 'Carrera 1', area_academica: 'tecnologia', modalidad: 'Presencial', duracion: '6 semestres',
  tipo: 'Tecnólogo', costo_matricula: 0, instituciones: institucion, ...extra,
});
const OPCIONES = [
  opcion('p1', inst('SENA', 'Cali')),
  opcion('p2', inst('UNAL', 'Bogotá'), { modalidad: 'Virtual' }),
  opcion('p3', inst('UdeA', 'Medellín')),
  opcion('p4', inst('UIS', 'Bucaramanga')),
];

async function montar() {
  const user = userEvent.setup();
  render(<Profesiones />);
  await screen.findByText('Carrera 1');
  return user;
}

async function abrirCarrera1(user) {
  await user.click(screen.getByRole('button', { name: /Carrera 1: ver/ }));
  const panel = await screen.findByRole('dialog', { name: 'Carrera 1' });
  await within(panel).findByText('SENA');
  return panel;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.obtenerEstadisticas.mockResolvedValue({ success: true, total: 12000, areas: [{ area: 'tecnologia', total: 3000 }] });
  api.obtenerCarreras.mockResolvedValue({
    success: true, total: 30, totalPages: 2,
    data: [carrera(1, { total_instituciones: 48 }), carrera(2, { modalidades: ['Virtual'] }), carrera(3), carrera(4)],
  });
  api.obtenerOpcionesCarrera.mockResolvedValue({ success: true, data: OPCIONES, total: OPCIONES.length });
});

describe('listado y filtros', () => {
  it('carga estadísticas y la primera página de carreras de todas las áreas', async () => {
    await montar();
    expect(api.obtenerCarreras).toHaveBeenCalledWith({ area: 'todos', search: '', page: 1, limit: 24 });
    expect(screen.getByText((12000).toLocaleString('es-CO'), { exact: false })).toBeInTheDocument();
  });

  it('cada carrera sale una sola vez con cuántas instituciones la ofrecen', async () => {
    await montar();
    expect(screen.getAllByText('Carrera 1')).toHaveLength(1);
    expect(screen.getByText('48 instituciones')).toBeInTheDocument();
    expect(screen.getByText(/30\s+carreras/)).toBeInTheDocument();
  });

  it('la búsqueda espera a que se deje de escribir y se puede borrar', async () => {
    const user = await montar();
    api.obtenerCarreras.mockClear();
    const caja = screen.getByPlaceholderText('Buscar carrera…');
    await user.type(caja, 'enfer');
    expect(api.obtenerCarreras).not.toHaveBeenCalled();
    await waitFor(() => expect(api.obtenerCarreras).toHaveBeenCalledWith(expect.objectContaining({ search: 'enfer', page: 1 })));
    expect(api.obtenerCarreras).toHaveBeenCalledTimes(1);

    await user.click(caja.parentElement.querySelector('button'));
    expect(caja).toHaveValue('');
  });

  it('cambiar de área reinicia la búsqueda', async () => {
    const user = await montar();
    await user.click(screen.getAllByRole('button', { name: /Salud/ })[0]);
    await waitFor(() => expect(api.obtenerCarreras).toHaveBeenLastCalledWith({ area: 'salud', search: '', page: 1, limit: 24 }));
  });

  it('filtrar por modalidad deja las carreras que se ofrecen así; Limpiar quita todos los filtros', async () => {
    const user = await montar();
    await user.click(screen.getByRole('button', { name: 'Virtual' }));
    expect(screen.getByText('Carrera 2')).toBeInTheDocument();
    expect(screen.queryByText('Carrera 1')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'A distancia' }));
    expect(screen.getByText(/No hay carreras que/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(screen.getByText('Carrera 1')).toBeInTheDocument();
  });

  it('"Cargar más" pide la página 2 y agrega los resultados', async () => {
    const user = await montar();
    api.obtenerCarreras.mockResolvedValueOnce({ success: true, total: 30, totalPages: 2, data: [carrera(5)] });
    await user.click(screen.getByRole('button', { name: 'Cargar más carreras ↓' }));
    expect(await screen.findByText('Carrera 5')).toBeInTheDocument();
    expect(screen.getByText('Carrera 1')).toBeInTheDocument();
    expect(api.obtenerCarreras).toHaveBeenLastCalledWith({ area: 'todos', search: '', page: 2, limit: 24 });
    expect(screen.queryByRole('button', { name: 'Cargar más carreras ↓' })).not.toBeInTheDocument();
  });

  it('si la API falla no rompe la página', async () => {
    api.obtenerCarreras.mockResolvedValue({ success: false, data: [], total: 0 });
    api.obtenerEstadisticas.mockResolvedValue({ success: false });
    render(<Profesiones />);
    expect(await screen.findByText(/No hay carreras que/)).toBeInTheDocument();
  });
});

describe('instituciones de una carrera', () => {
  it('al abrir una carrera pide sus opciones con la clave y las lista', async () => {
    const user = await montar();
    const panel = await abrirCarrera1(user);
    expect(api.obtenerOpcionesCarrera).toHaveBeenCalledWith('carrera 1');
    expect(within(panel).getByText('4 de 4 opciones')).toBeInTheDocument();
  });

  it('filtra por ciudad y modalidad, y "Quitar filtros" las devuelve', async () => {
    const user = await montar();
    const panel = await abrirCarrera1(user);

    await user.selectOptions(within(panel).getByLabelText('Ciudad'), 'Bogotá');
    expect(within(panel).getByText('UNAL')).toBeInTheDocument();
    expect(within(panel).queryByText('SENA')).not.toBeInTheDocument();

    await user.selectOptions(within(panel).getByLabelText('Modalidad'), 'Presencial');
    expect(within(panel).getByText('Ninguna opción coincide con esos filtros.')).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Quitar filtros' }));
    expect(within(panel).getByText('4 de 4 opciones')).toBeInTheDocument();
  });

  it('si fallan las opciones lo dice y se puede cerrar', async () => {
    api.obtenerOpcionesCarrera.mockResolvedValue({ success: false, data: [] });
    const user = await montar();
    await user.click(screen.getByRole('button', { name: /Carrera 1: ver/ }));
    const panel = await screen.findByRole('dialog', { name: 'Carrera 1' });
    expect(await within(panel).findByText(/No pudimos cargar las instituciones/)).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('detalle', () => {
  it('abre el detalle de una institución con sus datos de contacto y se cierra', async () => {
    const user = await montar();
    const panel = await abrirCarrera1(user);
    await user.click(within(panel).getAllByRole('button', { name: 'Ver detalle' })[0]);

    const correo = 'info@sena.edu.co';
    expect(await screen.findByRole('link', { name: correo })).toHaveAttribute('href', `mailto:${correo}`);
    const cerrar = screen.getAllByRole('button', { name: 'Cerrar' });
    await user.click(cerrar[cerrar.length - 1]);
    expect(screen.queryByRole('link', { name: correo })).not.toBeInTheDocument();
  });
});

describe('comparador', () => {
  async function marcar(user, panel, nombre) {
    await user.click(within(panel).getByRole('checkbox', { name: `Comparar ${nombre}` }));
  }

  it('permite máximo 3 programas y necesita al menos 2 para comparar', async () => {
    const user = await montar();
    const panel = await abrirCarrera1(user);

    await marcar(user, panel, 'SENA');
    expect(screen.getByText('1/3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Comparar \(/ })).toBeDisabled();

    await marcar(user, panel, 'UNAL');
    await marcar(user, panel, 'UdeA');
    expect(screen.getByText('3/3')).toBeInTheDocument();
    expect(within(panel).getByRole('checkbox', { name: 'Comparar UIS' })).toBeDisabled();

    await marcar(user, panel, 'UdeA');
    expect(screen.getByText('2/3')).toBeInTheDocument();
  });

  it('abre la tabla comparativa y deja quitar programas', async () => {
    const user = await montar();
    const panel = await abrirCarrera1(user);
    await marcar(user, panel, 'SENA');
    await marcar(user, panel, 'UNAL');
    await user.click(within(panel).getByRole('button', { name: 'Cerrar' }));

    await user.click(screen.getByRole('button', { name: /Comparar \(/ }));
    expect(screen.getByText('Comparar programas')).toBeInTheDocument();
    const tabla = document.querySelector('table');
    expect(within(tabla).getByText('Institución')).toBeInTheDocument();
    expect(within(tabla).getByText('SENA')).toBeInTheDocument();

    // Con 2 programas, quitar uno deja menos de 2 y el comparador se cierra
    await user.click(screen.getAllByRole('button', { name: 'Quitar Carrera 1' })[0]);
    expect(screen.queryByText('Comparar programas')).not.toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
  });

  it('la barra muestra carrera e institución, deja quitar uno y limpiar todo', async () => {
    const user = await montar();
    const panel = await abrirCarrera1(user);
    await marcar(user, panel, 'SENA');
    await marcar(user, panel, 'UNAL');
    await user.click(within(panel).getByRole('button', { name: 'Cerrar' }));

    expect(screen.getByText('Carrera 1 · SENA')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar Carrera 1 · UNAL de la comparación' }));
    expect(screen.getByText('1/3')).toBeInTheDocument();
    const barra = screen.getByText('1/3').parentElement;
    await user.click(within(barra).getByRole('button', { name: 'Limpiar' }));
    expect(screen.queryByText('1/3')).not.toBeInTheDocument();
  });
});
