// Semana 6 · Parte 4 (umbral 70%) · Julian
// Página Mi perfil: carga los datos, fecha de nacimiento con tres
// GlassSelect (día/mes/año) que calcula la edad, validaciones antes de
// guardar, respuesta del servicio y modo demo. perfilService es stub.
// Observaciones de la evaluación (25 nov), sugerencia 5: el perfil abre en
// modo lectura con "Editar perfil"; al editar hay "Cancelar" y "Guardar
// cambios" solo se habilita si algo cambió.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ok, falla } from '../../test/helpers';
import { calcularEdad } from '../../utils/calcularEdad';

vi.mock('../../components/Layout/DashboardLayout', () => ({ default: ({ children }) => <main>{children}</main> }));

const api = vi.hoisted(() => ({ obtenerPerfil: vi.fn(), actualizarPerfil: vi.fn() }));
vi.mock('../../services/perfilService', () => api);

import Perfil from './Perfil';

const ANIO = new Date().getFullYear();
const PERFIL = { id: 'p1', nombre: 'Ana', apellido: 'Ruiz', ciudad: 'Montería', nivel_educativo: 'Técnico', edad: null };

function Destino() {
  return <p>En {useLocation().pathname}</p>;
}

function montar(props = {}) {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/dashboard/perfil']}>
      <Routes>
        <Route path="/dashboard/perfil" element={<Perfil user={{ id: 'u1', email: 'ana@x.co' }} {...props} />} />
        <Route path="/dashboard/*" element={<Destino />} />
        <Route path="/dashboard" element={<Destino />} />
      </Routes>
    </MemoryRouter>,
  );
  return user;
}

// Espera a que cargue el perfil y abre el formulario.
async function editar(user) {
  await user.click(await screen.findByRole('button', { name: 'Editar perfil' }));
}

// Abre el GlassSelect que hoy muestra `actual` y elige `opcion`.
async function elegir(user, actual, opcion) {
  await user.click(screen.getByRole('button', { name: new RegExp(`^${actual}`) }));
  await user.click(screen.getByRole('button', { name: opcion }));
}

// Cambia el nombre para que el formulario tenga algo que guardar.
async function cambiarNombre(user, nuevo = 'Ana María') {
  const nombre = screen.getByDisplayValue('Ana');
  await user.clear(nombre);
  await user.type(nombre, nuevo);
}

const guardar = (user) => user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

beforeEach(() => {
  vi.clearAllMocks();
  api.obtenerPerfil.mockResolvedValue(ok(PERFIL));
  api.actualizarPerfil.mockResolvedValue({ success: true });
});

describe('carga del perfil', () => {
  it('abre en modo lectura con los datos guardados', async () => {
    montar();

    expect(await screen.findByRole('button', { name: 'Editar perfil' })).toBeEnabled();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Ruiz')).toBeInTheDocument();
    expect(screen.getByText('Montería')).toBeInTheDocument();
    expect(screen.getByText('Técnico')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    expect(screen.queryByDisplayValue('Ana')).toBeNull();
    expect(api.obtenerPerfil).toHaveBeenCalledWith('u1');
  });

  it('Editar perfil llena el formulario con los datos guardados', async () => {
    const user = montar();
    await editar(user);

    expect(screen.getByDisplayValue('Ana')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Ruiz')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Montería/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Técnico/ })).toBeInTheDocument();
  });

  it('con edad guardada la muestra y al editar estima el año', async () => {
    api.obtenerPerfil.mockResolvedValue(ok({ ...PERFIL, edad: 16 }));
    const user = montar();

    expect(await screen.findByText('16 años')).toBeInTheDocument();
    await editar(user);
    expect(screen.getByText('Eso te da 16 años.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(`^${ANIO - 16}`) })).toBeInTheDocument();
  });

  it('los datos que faltan se muestran con un guion', async () => {
    api.obtenerPerfil.mockResolvedValue(ok({ ...PERFIL, ciudad: null, nivel_educativo: null }));
    montar();

    await screen.findByRole('button', { name: 'Editar perfil' });
    // Ciudad, edad y nivel educativo vacíos
    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('si el perfil no carga abre directo el formulario vacío', async () => {
    api.obtenerPerfil.mockResolvedValue(falla('x'));
    montar();

    expect(await screen.findByRole('button', { name: /^Elegir ciudad/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar perfil' })).toBeNull();
    expect(screen.queryByText(/Eso te da/)).toBeNull();
  });

  it('sin sesión se queda cargando y no llama al servicio', () => {
    render(<MemoryRouter><Perfil user={null} /></MemoryRouter>);

    expect(screen.getByText('Cargando…')).toBeInTheDocument();
    expect(api.obtenerPerfil).not.toHaveBeenCalled();
  });
});

describe('editar y cancelar', () => {
  it('sin cambios Guardar está deshabilitado y lo explica', async () => {
    const user = montar();
    await editar(user);

    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.getByText('Todavía no hay cambios para guardar.')).toBeInTheDocument();
  });

  it('al cambiar algo se habilita Guardar, y si se deshace el cambio se vuelve a deshabilitar', async () => {
    const user = montar();
    await editar(user);

    await cambiarNombre(user, 'Ana María');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    expect(screen.queryByText('Todavía no hay cambios para guardar.')).toBeNull();

    const nombre = screen.getByDisplayValue('Ana María');
    await user.clear(nombre);
    await user.type(nombre, 'Ana');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('Cancelar descarta los cambios, vuelve a lectura y no guarda', async () => {
    const user = montar();
    await editar(user);
    await cambiarNombre(user, 'Otra');
    await elegir(user, 'Montería', 'Sincelejo');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: 'Editar perfil' })).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Montería')).toBeInTheDocument();
    expect(screen.queryByText('Otra')).toBeNull();
    expect(api.actualizarPerfil).not.toHaveBeenCalled();

    // Al volver a editar el formulario arranca con lo guardado, no con lo descartado
    await editar(user);
    expect(screen.getByDisplayValue('Ana')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Montería/ })).toBeInTheDocument();
  });

  it('Cancelar también borra un mensaje de error anterior', async () => {
    api.actualizarPerfil.mockResolvedValueOnce({ success: false, error: 'Falló' });
    const user = montar();
    await editar(user);
    await cambiarNombre(user);
    await guardar(user);
    expect(await screen.findByText('Falló')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByText('Falló')).toBeNull();
  });
});

describe('guardar', () => {
  it('envía los cambios y la edad calculada, y vuelve a lectura con los datos nuevos', async () => {
    const user = montar();
    await editar(user);
    await cambiarNombre(user, 'Ana María');
    await elegir(user, 'Montería', 'Sincelejo');
    await elegir(user, 'Mes', 'Enero');
    await elegir(user, 'Día', '1');
    await elegir(user, 'Año', String(ANIO - 20));
    await elegir(user, 'Técnico', 'Universitario');
    const edad = calcularEdad('1', '1', String(ANIO - 20));

    await guardar(user);

    expect(api.actualizarPerfil).toHaveBeenCalledWith('u1', {
      nombre: 'Ana María', apellido: 'Ruiz', ciudad: 'Sincelejo', nivel_educativo: 'Universitario', edad,
    });
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar perfil' })).toBeInTheDocument();
    expect(screen.getByText('Ana María')).toBeInTheDocument();
    expect(screen.getByText('Sincelejo')).toBeInTheDocument();
    expect(screen.getByText(`${edad} años`)).toBeInTheDocument();
  });

  it('tras guardar, Cancelar en una nueva edición vuelve a lo recién guardado', async () => {
    const user = montar();
    await editar(user);
    await cambiarNombre(user, 'Ana María');
    await guardar(user);
    await screen.findByText('Cambios guardados.');

    await editar(user);
    expect(screen.queryByText('Cambios guardados.')).toBeNull();
    const nombre = screen.getByDisplayValue('Ana María');
    await user.clear(nombre);
    await user.type(nombre, 'Borrador');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByText('Ana María')).toBeInTheDocument();
  });

  it('sin tocar la fecha guarda con la edad null', async () => {
    const user = montar();
    await editar(user);
    await cambiarNombre(user);

    await guardar(user);

    expect(api.actualizarPerfil).toHaveBeenCalledWith('u1', expect.objectContaining({ edad: null }));
  });

  it('con la fecha incompleta avisa y no guarda', async () => {
    const user = montar();
    await editar(user);
    await elegir(user, 'Mes', 'Marzo');

    await guardar(user);

    expect(screen.getByText('Completá día, mes y año de nacimiento.')).toBeInTheDocument();
    expect(api.actualizarPerfil).not.toHaveBeenCalled();
  });

  it('comportamiento actual: con edad guardada y sin completar día y mes, no deja guardar', async () => {
    // El año se precarga desde la edad, así que cuenta como "fecha tocada".
    api.obtenerPerfil.mockResolvedValue(ok({ ...PERFIL, edad: 16 }));
    const user = montar();
    await editar(user);
    await cambiarNombre(user);

    await guardar(user);

    expect(screen.getByText('Completá día, mes y año de nacimiento.')).toBeInTheDocument();
    expect(api.actualizarPerfil).not.toHaveBeenCalled();
  });

  it('una fecha que da menos de 14 años no se guarda', async () => {
    const user = montar();
    await editar(user);
    // 31 de diciembre del año más reciente de la lista: 13 años salvo el propio 31-dic
    await elegir(user, 'Mes', 'Diciembre');
    await elegir(user, 'Día', '31');
    await elegir(user, 'Año', String(ANIO - 14));

    await guardar(user);

    if (calcularEdad('31', '12', String(ANIO - 14)) < 14) {
      expect(screen.getByText('La fecha de nacimiento da una edad fuera de 14–100 años.')).toBeInTheDocument();
      expect(api.actualizarPerfil).not.toHaveBeenCalled();
    } else {
      expect(api.actualizarPerfil).toHaveBeenCalled();
    }
  });

  it('cambiar el mes borra el día y ajusta los días disponibles (febrero bisiesto)', async () => {
    const user = montar();
    await editar(user);
    await elegir(user, 'Mes', 'Enero');
    await elegir(user, 'Día', '31');
    await elegir(user, 'Enero', 'Febrero');

    await user.click(screen.getByRole('button', { name: /^Día/ }));
    expect(screen.getByRole('button', { name: '29' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '30' })).toBeNull();
  });

  it('muestra el error del servicio, o uno genérico si no lo trae, y sigue en edición', async () => {
    api.actualizarPerfil.mockResolvedValueOnce({ success: false, error: 'La edad debe ser un número entero entre 14 y 100' });
    api.actualizarPerfil.mockResolvedValueOnce({ success: false });
    const user = montar();
    await editar(user);
    await cambiarNombre(user);

    await guardar(user);
    expect(await screen.findByText('La edad debe ser un número entero entre 14 y 100')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Ana María')).toBeInTheDocument();

    await guardar(user);
    expect(await screen.findByText('No se pudo guardar. Intentá de nuevo.')).toBeInTheDocument();
  });

  it('en modo demo Editar perfil está deshabilitado y lo explica', async () => {
    montar({ isDemoMode: true });

    expect(await screen.findByRole('button', { name: 'Editar perfil' })).toBeDisabled();
    expect(screen.getByText('No disponible en modo demo.')).toBeInTheDocument();
  });
});

describe('navegación y selector', () => {
  it('Personalizar va a Broti', async () => {
    const user = montar();
    await user.click(await screen.findByRole('button', { name: 'Personalizar →' }));
    expect(screen.getByText('En /dashboard/broti')).toBeInTheDocument();
  });

  it('Volver regresa al dashboard', async () => {
    const user = montar();
    await user.click(await screen.findByRole('button', { name: '← Volver' }));
    expect(screen.getByText('En /dashboard')).toBeInTheDocument();
  });

  it('el selector se cierra con Escape o con un clic afuera', async () => {
    const user = montar();
    await editar(user);

    await user.click(screen.getByRole('button', { name: /^Mes/ }));
    expect(screen.getByRole('button', { name: 'Julio' })).toBeInTheDocument();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Julio' }));
    fireEvent.mouseLeave(screen.getByRole('button', { name: 'Julio' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Julio' })).toBeNull();

    await user.click(screen.getByRole('button', { name: /^Mes/ }));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('button', { name: 'Julio' })).toBeNull();
  });
});
