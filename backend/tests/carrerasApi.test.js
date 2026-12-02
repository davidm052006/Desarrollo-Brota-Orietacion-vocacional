// GET /api/programas/carreras y /carreras/:clave/opciones
// (observación 2 de la evaluación del 25 nov: no repetir carreras).
// Supabase va simulado: se prueba el contrato HTTP y qué parámetros
// llegan a las funciones SQL. El SQL se prueba contra la BD real en
// tests/integracion/carreras.bd.test.js.
const path = require('path');
const request = require('supertest');

const filaDerecho = {
  clave: 'derecho',
  nombre: 'Derecho',
  area_academica: 'juridico',
  total_instituciones: '48',
  total_programas: '52',
  total_ciudades: '20',
  modalidades: ['Presencial', 'Virtual'],
  tipos: ['Universitaria'],
  costo_minimo: 0,
  total_carreras: '30',
};

describe('API de carreras agrupadas', () => {
  let app;
  let rpc;
  let respuesta;

  beforeEach(() => {
    jest.resetModules();
    respuesta = { data: [filaDerecho], error: null };
    rpc = jest.fn(() => Promise.resolve(respuesta));
    jest.doMock(path.resolve(__dirname, '../src/config/supabase'), () => ({
      auth: { getUser: jest.fn() },
      from: jest.fn(),
      rpc,
    }));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    app = require('../src/server');
  });

  afterEach(() => jest.restoreAllMocks());

  it('CAR-01 devuelve una fila por carrera con conteos numéricos y la paginación', async () => {
    const res = await request(app).get('/api/programas/carreras');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: [{
        clave: 'derecho',
        nombre: 'Derecho',
        area_academica: 'juridico',
        total_instituciones: 48,
        total_programas: 52,
        total_ciudades: 20,
        modalidades: ['Presencial', 'Virtual'],
        tipos: ['Universitaria'],
        costo_minimo: 0,
      }],
      total: 30,
      page: 1,
      limit: 24,
      totalPages: 2,
    });
    expect(rpc).toHaveBeenCalledWith('listar_carreras', {
      p_area: null, p_busqueda: null, p_offset: 0, p_limite: 24,
    });
  });

  it('CAR-02 pasa área, búsqueda y página a la función SQL', async () => {
    await request(app).get('/api/programas/carreras?area=juridico&search=%20dere%20&page=3&limit=10');

    expect(rpc).toHaveBeenCalledWith('listar_carreras', {
      p_area: 'juridico', p_busqueda: 'dere', p_offset: 20, p_limite: 10,
    });
  });

  it('CAR-03 "todos" no filtra por área y page/limit inválidos usan valores seguros', async () => {
    await request(app).get('/api/programas/carreras?area=todos&page=-4&limit=5000');

    expect(rpc).toHaveBeenCalledWith('listar_carreras', {
      p_area: null, p_busqueda: null, p_offset: 0, p_limite: 100,
    });
  });

  it('CAR-04 sin resultados devuelve lista vacía y total 0', async () => {
    respuesta = { data: [], error: null };

    const res = await request(app).get('/api/programas/carreras?search=zzz');

    expect(res.body).toMatchObject({ success: true, data: [], total: 0, totalPages: 0 });
  });

  it('CAR-05 un error de la BD responde 500 sin filtrar el detalle', async () => {
    respuesta = { data: null, error: { message: 'function listar_carreras does not exist' } };

    const res = await request(app).get('/api/programas/carreras');

    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('listar_carreras');
  });

  it('CAR-06 opciones de una carrera con filtros de ciudad y modalidad', async () => {
    const opcion = {
      id: 'p1', nombre: 'Derecho', tipo: 'Universitaria', area_academica: 'juridico',
      duracion: '10 semestres', modalidad: 'Presencial', costo_matricula: 0,
      instituciones: { nombre: 'Universidad de Córdoba', ciudad: 'Montería' },
    };
    respuesta = { data: [opcion], error: null };

    const res = await request(app)
      .get(`/api/programas/carreras/${encodeURIComponent('derecho')}/opciones?ciudad=Montería&modalidad=Presencial`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: [opcion], total: 1 });
    expect(rpc).toHaveBeenCalledWith('opciones_carrera', {
      p_clave: 'derecho', p_ciudad: 'Montería', p_modalidad: 'Presencial',
    });
  });

  it('CAR-07 opciones sin filtros manda null y una clave demasiado larga responde 400', async () => {
    await request(app).get('/api/programas/carreras/ingenieria%20de%20sistemas/opciones');
    expect(rpc).toHaveBeenCalledWith('opciones_carrera', {
      p_clave: 'ingenieria de sistemas', p_ciudad: null, p_modalidad: null,
    });

    rpc.mockClear();
    const res = await request(app).get(`/api/programas/carreras/${'x'.repeat(201)}/opciones`);
    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});
