// RAG · filtros SQL: de la pregunta a filtros seguros (lista blanca).
// Ollama y Supabase están simulados.

const mockRpc = jest.fn();
jest.mock('../../src/config/supabase', () => ({ rpc: (...args) => mockRpc(...args) }));

const mockOllama = jest.fn();
jest.mock('../../src/rag/embeddings', () => ({
  ...jest.requireActual('../../src/rag/embeddings'),
  llamarOllama: (...args) => mockOllama(...args),
}));

const {
  extraerFiltros, validarFiltros, filtrosPorPalabras, esquemaFiltros,
  aParametrosSql, describirFiltros, limpiarCache,
} = require('../../src/rag/filtrosSql');

const VALORES = {
  modalidad: ['A distancia', 'Presencial', 'Virtual'],
  tipo: ['Pregrado', 'Técnico', 'Tecnológico'],
  ciudad: ['Bogotá', 'Medellín'],
};

beforeEach(() => {
  limpiarCache();
  mockRpc.mockReset().mockResolvedValue({ data: VALORES, error: null });
  mockOllama.mockReset();
});

describe('validarFiltros (lista blanca)', () => {
  test('acepta valores de la BD sin importar mayúsculas ni tildes', () => {
    expect(validarFiltros({ modalidad: 'virtual', ciudad: 'medellin', tipo: null, costo_maximo: null }, VALORES))
      .toEqual({ modalidad: 'Virtual', ciudad: 'Medellín' });
  });

  test('descarta valores que no existen y costos inválidos', () => {
    expect(validarFiltros({ modalidad: 'Nocturna', ciudad: "x'; DROP TABLE programas; --", costo_maximo: -5 }, VALORES))
      .toEqual({});
  });

  test('acepta costo 0 (gratis)', () => {
    expect(validarFiltros({ costo_maximo: 0 }, VALORES)).toEqual({ costo_maximo: 0 });
  });
});

describe('filtrosPorPalabras (reglas fijas)', () => {
  test('detecta valores literales, también en plural', () => {
    expect(filtrosPorPalabras('programas técnicos virtuales en Medellín', VALORES))
      .toEqual({ tipo: 'Técnico', modalidad: 'Virtual', ciudad: 'Medellín' });
  });

  test('el tema "tecnología" no activa el tipo Tecnológico', () => {
    expect(filtrosPorPalabras('me gusta la tecnología', VALORES)).toEqual({});
  });

  test('valores de varias palabras ("A distancia")', () => {
    expect(filtrosPorPalabras('algo a distancia', VALORES)).toEqual({ modalidad: 'A distancia' });
  });
});

describe('esquemaFiltros', () => {
  test('obliga al modelo a elegir valores de la BD o null', () => {
    const esquema = esquemaFiltros(VALORES);
    expect(esquema.required).toEqual(['modalidad', 'tipo', 'ciudad', 'costo_maximo']);
    expect(esquema.properties.ciudad.enum).toEqual(['Bogotá', 'Medellín', null]);
    expect(esquema.properties.costo_maximo).toEqual({ type: ['integer', 'null'] });
  });
});

describe('extraerFiltros', () => {
  test('pide JSON con esquema a llama3.2:3b y mezcla con las reglas fijas', async () => {
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: 'Virtual', tipo: null, ciudad: null, costo_maximo: 0 }) },
    });

    const filtros = await extraerFiltros('algo gratis desde mi casa en Bogotá');

    expect(filtros).toEqual({ modalidad: 'Virtual', costo_maximo: 0, ciudad: 'Bogotá' });
    const [ruta, cuerpo] = mockOllama.mock.calls[0];
    expect(ruta).toBe('/api/chat');
    expect(cuerpo.model).toBe('llama3.2:3b');
    expect(cuerpo.format.type).toBe('object');
    expect(cuerpo.messages[1]).toEqual({ role: 'user', content: 'algo gratis desde mi casa en Bogotá' });
  });

  test('si el modelo no devuelve JSON, quedan solo las reglas fijas', async () => {
    mockOllama.mockResolvedValue({ message: { content: 'no sé' } });
    expect(await extraerFiltros('algo presencial')).toEqual({ modalidad: 'Presencial' });
  });

  test('pide los valores a la BD una sola vez', async () => {
    mockOllama.mockResolvedValue({ message: { content: '{}' } });
    await extraerFiltros('a');
    await extraerFiltros('b');
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith('rag_valores_filtros');
  });

  test('propaga el error si no puede leer los valores', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'sin permiso' } });
    await expect(extraerFiltros('a')).rejects.toThrow('rag_valores_filtros falló: sin permiso');
  });
});

describe('aParametrosSql y describirFiltros', () => {
  const filtros = { modalidad: 'Virtual', costo_maximo: 2000000 };

  test('traduce a los parámetros de match_programas', () => {
    expect(aParametrosSql(filtros)).toEqual({ filtro_modalidad: 'Virtual', costo_maximo: 2000000 });
  });

  test('muestra la parte WHERE de la consulta', () => {
    expect(describirFiltros(filtros)).toBe("p.modalidad = 'Virtual' AND p.costo_matricula <= 2000000");
    expect(describirFiltros({})).toBe('(sin filtros: solo embeddings)');
  });
});
