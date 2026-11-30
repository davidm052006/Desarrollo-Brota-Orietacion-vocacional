import { afterEach, describe, expect, it, vi } from 'vitest';
import { obtenerProgramas } from './programasService';

// Red simulada sin servicio externo ni dependencias nuevas.
afterEach(() => vi.unstubAllGlobals());

function simularRespuesta(body, status = 200, contentType = 'application/json') {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => contentType },
    json: async () => body,
  }));
}

describe('Semana 6 / Edward — contratos de respuesta de programasService', () => {
  it('devuelve datos y metadatos de una respuesta exitosa', async () => {
    simularRespuesta({
      success: true,
      data: [{
        id: 'p-1',
        nombre: 'Ingeniería',
        tipo: 'Profesional',
        area_academica: 'tecnologia',
        duracion: '10 semestres',
        modalidad: 'Presencial',
        costo_matricula: 1000000,
        instituciones: null,
      }],
      total: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
    });

    const resultado = await obtenerProgramas({ page: 1, limit: 1 });

    expect(resultado).toEqual({
      success: true,
      data: [{
        id: 'p-1',
        nombre: 'Ingeniería',
        tipo: 'Profesional',
        area_academica: 'tecnologia',
        duracion: '10 semestres',
        modalidad: 'Presencial',
        costo_matricula: 1000000,
        instituciones: null,
      }],
      total: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
    });
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(
      /\/api\/programas\?page=1&limit=1$/,
    ));
  });

  it('convierte el 404 JSON del backend en un error consumible por la interfaz', async () => {
    simularRespuesta({ success: false, message: 'Ruta no encontrada' }, 404);

    const resultado = await obtenerProgramas();

    expect(resultado).toEqual({
      success: false,
      error: 'Ruta no encontrada',
      data: [],
      total: 0,
    });
  });

  it('convierte el 500 genérico del backend en un error consumible por la interfaz', async () => {
    simularRespuesta({ success: false, message: 'Error interno del servidor' }, 500);

    const resultado = await obtenerProgramas({ page: -1 });

    expect(resultado).toEqual({
      success: false,
      error: 'Error interno del servidor',
      data: [],
      total: 0,
    });
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(
      /\/api\/programas\?page=-1&limit=24$/,
    ));
  });

  it('no rompe la interfaz si el servidor responde HTML', async () => {
    simularRespuesta(null, 502, 'text/html');
    const resultado = await obtenerProgramas();

    expect(resultado).toMatchObject({ success: false, data: [], total: 0 });
  });
});
