// Observaciones de la evaluación (25 nov), sugerencia 5 · Julian
// Mi institución: datos oficiales (solo lectura) y el cuestionario de
// contacto. El cuestionario abre en modo lectura con "Editar cuestionario";
// al editar hay "Cancelar" y "Guardar cambios" solo se habilita si algo
// cambió. Si nunca se llenó, abre directo el formulario. perfilService stub.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ok, falla, campo } from '../../../test/helpers';

vi.mock('../../../components/Layout/DashboardLayout', () => ({ default: ({ children }) => <main>{children}</main> }));
vi.mock('./components/InstitucionNav', () => ({ default: () => null }));

const api = vi.hoisted(() => ({ obtenerPerfil: vi.fn(), actualizarPerfil: vi.fn() }));
vi.mock('../../../services/perfilService', () => api);

import PerfilInstitucion from './PerfilInstitucion';

const INSTITUCION = { nombre: 'Universidad de Córdoba', tipo: 'Pública', ciudad: 'Montería', departamento: 'Córdoba', direccion: 'Cra 6', sitio_web: 'unicordoba.edu.co' };
const PERFIL = {
  id: 'p1', institucion_id: 'i1', institucion: INSTITUCION,
  institucion_contacto: 'Laura Díaz', telefono: '3001234567', institucion_descripcion: 'Universidad pública',
};

function montar() {
  const user = userEvent.setup();
  render(<MemoryRouter><PerfilInstitucion user={{ id: 'u1' }} /></MemoryRouter>);
  return user;
}

const editar = async (user) => user.click(await screen.findByRole('button', { name: 'Editar cuestionario' }));
const guardar = (user) => user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

async function cambiarTelefono(user, nuevo = '3119998877') {
  const tel = campo('Teléfono de contacto');
  await user.clear(tel);
  await user.type(tel, nuevo);
}

beforeEach(() => {
  vi.clearAllMocks();
  api.obtenerPerfil.mockResolvedValue(ok(PERFIL));
  api.actualizarPerfil.mockResolvedValue({ success: true });
});

describe('carga', () => {
  it('muestra los datos oficiales y el cuestionario en modo lectura', async () => {
    montar();

    expect(await screen.findByRole('button', { name: 'Editar cuestionario' })).toBeEnabled();
    expect(screen.getByText('Universidad de Córdoba')).toBeInTheDocument();
    expect(screen.getByText('Montería, Córdoba')).toBeInTheDocument();
    expect(screen.getByText('Laura Díaz')).toBeInTheDocument();
    expect(screen.getByText('3001234567')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    expect(screen.queryByDisplayValue('Laura Díaz')).toBeNull();
    expect(api.obtenerPerfil).toHaveBeenCalledWith('u1');
  });

  it('si la cuenta no está vinculada a una institución, lo avisa y no muestra el cuestionario', async () => {
    api.obtenerPerfil.mockResolvedValue(ok({ ...PERFIL, institucion_id: null, institucion: null }));
    montar();

    expect(await screen.findByText(/no está vinculada/)).toBeInTheDocument();
    expect(screen.queryByText('Cuestionario de contacto')).toBeNull();
  });

  it('si el cuestionario nunca se llenó, abre directo el formulario', async () => {
    api.obtenerPerfil.mockResolvedValue(ok({ ...PERFIL, institucion_contacto: null, telefono: null, institucion_descripcion: null }));
    montar();

    expect(await screen.findByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Editar cuestionario' })).toBeNull();
  });
});

describe('editar y cancelar', () => {
  it('"Editar cuestionario" abre el formulario con los datos guardados', async () => {
    const user = montar();
    await editar(user);

    expect(campo('Nombre de la persona de contacto')).toHaveValue('Laura Díaz');
    expect(campo('Teléfono de contacto')).toHaveValue('3001234567');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled();
  });

  it('"Guardar cambios" está deshabilitado mientras no haya cambios', async () => {
    const user = montar();
    await editar(user);

    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.getByText('Todavía no hay cambios para guardar.')).toBeInTheDocument();

    await cambiarTelefono(user);
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
  });

  it('volver a escribir lo mismo que estaba guardado deshabilita otra vez "Guardar"', async () => {
    const user = montar();
    await editar(user);
    await cambiarTelefono(user);
    await cambiarTelefono(user, '3001234567');

    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('"Cancelar" descarta los cambios y vuelve a lectura sin llamar al servicio', async () => {
    const user = montar();
    await editar(user);
    await cambiarTelefono(user);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByText('3001234567')).toBeInTheDocument();
    expect(screen.queryByText('3119998877')).toBeNull();
    expect(api.actualizarPerfil).not.toHaveBeenCalled();

    await editar(user);
    expect(campo('Teléfono de contacto')).toHaveValue('3001234567');
  });
});

describe('guardar', () => {
  it('guarda, vuelve a lectura con los datos nuevos y avisa', async () => {
    const user = montar();
    await editar(user);
    await cambiarTelefono(user);
    await guardar(user);

    expect(api.actualizarPerfil).toHaveBeenCalledWith('u1', {
      institucion_contacto: 'Laura Díaz', telefono: '3119998877', institucion_descripcion: 'Universidad pública',
    });
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(screen.getByText('3119998877')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar cuestionario' })).toBeInTheDocument();
  });

  it('después de guardar, Cancelar restaura lo recién guardado y no lo anterior', async () => {
    const user = montar();
    await editar(user);
    await cambiarTelefono(user);
    await guardar(user);
    await editar(user);
    await cambiarTelefono(user, '3200000000');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByText('3119998877')).toBeInTheDocument();
  });

  it('exige contacto y teléfono', async () => {
    const user = montar();
    await editar(user);
    await user.clear(campo('Teléfono de contacto'));
    await guardar(user);

    expect(screen.getByText('Nombre de contacto y teléfono son obligatorios.')).toBeInTheDocument();
    expect(api.actualizarPerfil).not.toHaveBeenCalled();
  });

  it('si el servicio falla, muestra el error y sigue editando', async () => {
    api.actualizarPerfil.mockResolvedValue(falla('Sin conexión'));
    const user = montar();
    await editar(user);
    await cambiarTelefono(user);
    await guardar(user);

    expect(await screen.findByText('Sin conexión')).toBeInTheDocument();
    expect(campo('Teléfono de contacto')).toHaveValue('3119998877');
    expect(screen.queryByRole('button', { name: 'Editar cuestionario' })).toBeNull();
  });
});
