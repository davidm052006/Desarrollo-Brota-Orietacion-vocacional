const mockSupabase = { from: jest.fn() };
const mockIndexarPrograma = jest.fn();

jest.mock('../../src/config/supabase', () => mockSupabase);
jest.mock('../../src/rag/indexadorProgramas', () => ({
  indexarPrograma: (...args) => mockIndexarPrograma(...args),
}));

const { actualizarMiPrograma } = require('../../src/controllers/institucion/programasController');

let queries;

function crearQuery() {
  const query = {
    select: jest.fn(() => query),
    eq: jest.fn(() => query),
    single: jest.fn(async () => ({
      data: { institucion_id: 'institucion-1' },
      error: null,
    })),
    update: jest.fn(() => query),
    then: (resolve, reject) => Promise.resolve({ error: null }).then(resolve, reject),
  };
  queries.push(query);
  return query;
}

function crearRespuesta() {
  const res = {
    statusCode: 200,
    body: null,
    status: jest.fn((statusCode) => {
      res.statusCode = statusCode;
      return res;
    }),
    json: jest.fn((body) => {
      res.body = body;
      return res;
    }),
  };
  return res;
}

beforeEach(() => {
  queries = [];
  mockSupabase.from.mockImplementation(crearQuery);
  mockIndexarPrograma.mockReset().mockResolvedValue({});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('actualizarMiPrograma', () => {
  const req = {
    params: { id: 'programa-1' },
    institucionId: 'institucion-1',
    body: { descripcion: 'Descripción actualizada', activo: true },
  };

  it('espera a indexar el programa después de guardarlo', async () => {
    const res = crearRespuesta();

    await actualizarMiPrograma(req, res);

    expect(queries[1].update).toHaveBeenCalledWith({
      descripcion: 'Descripción actualizada',
      requisitos: undefined,
      costo_matricula: null,
      activo: true,
    });
    expect(mockIndexarPrograma).toHaveBeenCalledWith('programa-1');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ success: true, message: 'Programa actualizado' });
  });

  it('informa que la indexación quedó pendiente si falla después de guardar', async () => {
    mockIndexarPrograma.mockRejectedValue(new Error('Ollama no disponible'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = crearRespuesta();

    await actualizarMiPrograma(req, res);

    expect(res.statusCode).toBe(503);
    expect(res.body).toMatchObject({ success: false, indexacionPendiente: true });
    expect(res.body.message).toContain('El programa se guardó');
  });
});
