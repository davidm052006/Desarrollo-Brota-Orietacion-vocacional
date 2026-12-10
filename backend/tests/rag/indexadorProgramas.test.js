const mockSupabase = { from: jest.fn() };
const mockGenerarEmbeddings = jest.fn();

jest.mock('../../src/config/supabase', () => mockSupabase);
jest.mock('../../src/rag/embeddings', () => ({
  MODELO: 'bge-m3',
  generarEmbeddings: (...args) => mockGenerarEmbeddings(...args),
  aVectorPg: (vector) => `[${vector.join(',')}]`,
  textoPrograma: (programa) => `Programa: ${programa.nombre}`,
}));

const { calcularHashContenido } = require('../../src/utils/calcularHashContenido');
const { indexarPrograma, indexarTodosProgramas } = require('../../src/rag/indexadorProgramas');

const db = {
  programa: null,
  programas: [],
  existentes: [],
  upserts: [],
  eliminados: [],
};

function crearQuery(tabla) {
  let operacion = 'select';
  const query = {
    select: jest.fn(() => query),
    eq: jest.fn((columna, valor) => {
      if (operacion === 'delete' && columna === 'programa_id') {
        db.eliminados.push(valor);
      }
      return query;
    }),
    order: jest.fn(() => query),
    range: jest.fn(() => query),
    maybeSingle: jest.fn(async () => ({ data: db.programa, error: null })),
    delete: jest.fn(() => {
      operacion = 'delete';
      return query;
    }),
    upsert: jest.fn((filas) => {
      db.upserts.push(filas);
      return Promise.resolve({ error: null });
    }),
    then: (resolve, reject) => {
      const datos = operacion === 'delete'
        ? { data: null, error: null }
        : { data: tabla === 'programas' ? db.programas : db.existentes, error: null };
      return Promise.resolve(datos).then(resolve, reject);
    },
  };
  return query;
}

beforeEach(() => {
  db.programa = {
    id: 'programa-1',
    nombre: 'Programa de prueba',
    activo: true,
    instituciones: { nombre: 'Institución de prueba', ciudad: 'Bogotá' },
  };
  db.programas = [db.programa];
  db.existentes = [];
  db.upserts = [];
  db.eliminados = [];
  mockSupabase.from.mockImplementation((tabla) => crearQuery(tabla));
  mockGenerarEmbeddings.mockReset().mockResolvedValue([[0.1, 0.2]]);
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('indexadorProgramas', () => {
  it('indexa un programa activo y guarda su hash', async () => {
    await indexarPrograma('programa-1');

    expect(mockGenerarEmbeddings).toHaveBeenCalledWith(['Programa: Programa de prueba']);
    expect(db.upserts).toHaveLength(1);
    expect(db.upserts[0][0]).toMatchObject({
      programa_id: 'programa-1',
      hash_contenido: calcularHashContenido('Programa: Programa de prueba'),
      modelo: 'bge-m3',
    });
  });

  it('omite la generación si el hash y el modelo ya coinciden', async () => {
    db.existentes = [{
      programa_id: 'programa-1',
      hash_contenido: calcularHashContenido('Programa: Programa de prueba'),
      modelo: 'bge-m3',
    }];

    const resultado = await indexarPrograma('programa-1');

    expect(resultado).toMatchObject({ programasActivos: 1, yaAlDia: 1, porIndexar: 0 });
    expect(mockGenerarEmbeddings).not.toHaveBeenCalled();
    expect(db.upserts).toHaveLength(0);
  });

  it('elimina el embedding si el programa está inactivo', async () => {
    db.programa.activo = false;

    await indexarPrograma('programa-1');

    expect(db.eliminados).toEqual(['programa-1']);
    expect(mockGenerarEmbeddings).not.toHaveBeenCalled();
  });

  it('indexa todos los programas activos mediante el mismo procesamiento por lotes', async () => {
    db.programas = [
      db.programa,
      { ...db.programa, id: 'programa-2', nombre: 'Otro programa' },
    ];
    mockGenerarEmbeddings.mockResolvedValue([[0.1, 0.2], [0.3, 0.4]]);

    const resultado = await indexarTodosProgramas();

    expect(resultado).toMatchObject({ programasActivos: 2, porIndexar: 2 });
    expect(mockGenerarEmbeddings).toHaveBeenCalledWith([
      'Programa: Programa de prueba',
      'Programa: Otro programa',
    ]);
    expect(db.upserts[0]).toHaveLength(2);
  });
});
