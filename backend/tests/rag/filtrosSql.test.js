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
  analizarPregunta, extraerFiltros, validarFiltros, filtrosNoDisponibles, respaldadoPorPregunta, filtrosPorPalabras, esquemaFiltros,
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
    expect(esquema.required).toEqual(['modalidad', 'tipo', 'ciudad', 'costo_maximo', 'sobre_estudios']);
    expect(esquema.properties.sobre_estudios).toEqual({ type: 'boolean' });
    expect(esquema.properties.modalidad.enum).toEqual(['A distancia', 'Presencial', 'Virtual', null]);
    expect(esquema.properties.costo_maximo).toEqual({ type: ['integer', 'null'] });
  });

  test('la ciudad es texto libre para poder avisar si no existe', () => {
    expect(esquemaFiltros(VALORES).properties.ciudad).toEqual({ type: ['string', 'null'] });
  });
});

describe('respaldadoPorPregunta (el modelo no agrega filtros que nadie pidió)', () => {
  test('acepta el valor o un sinónimo escrito en la pregunta', () => {
    expect(respaldadoPorPregunta('modalidad', 'Virtual', 'algo desde mi casa')).toBe(true);
    expect(respaldadoPorPregunta('modalidad', 'Virtual', 'programas virtuales')).toBe(true);
    expect(respaldadoPorPregunta('tipo', 'Pregrado', 'quiero ir a la universidad')).toBe(true);
  });

  test('rechaza un valor deducido del tema', () => {
    expect(respaldadoPorPregunta('modalidad', 'Virtual', 'técnicos gratis para trabajar en el campo')).toBe(false);
    expect(respaldadoPorPregunta('ciudad', 'Bogotá', 'quiero cuidar enfermos')).toBe(false);
  });

  test('el costo solo vale si la pregunta habla de dinero', () => {
    expect(respaldadoPorPregunta('costo_maximo', 0, 'algo gratis')).toBe(true);
    expect(respaldadoPorPregunta('costo_maximo', 2000000, 'menos de 2 millones')).toBe(true);
    expect(respaldadoPorPregunta('costo_maximo', 0, 'quiero cuidar enfermos')).toBe(false);
  });
});

describe('filtrosNoDisponibles', () => {
  test('detecta una ciudad pedida que no está en la BD', () => {
    expect(filtrosNoDisponibles({ ciudad: 'Cali' }, VALORES, 'medicina en Cali'))
      .toEqual([{ filtro: 'ciudad', pedido: 'Cali', disponibles: ['Bogotá', 'Medellín'] }]);
  });

  test('ignora una ciudad que el modelo se inventó (no está en la pregunta)', () => {
    expect(filtrosNoDisponibles({ ciudad: 'Cali' }, VALORES, 'quiero estudiar medicina')).toEqual([]);
  });

  test('no avisa si la ciudad sí existe', () => {
    expect(filtrosNoDisponibles({ ciudad: 'medellin' }, VALORES, 'algo en Medellín')).toEqual([]);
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

  test('analizarPregunta separa los filtros válidos de lo que no existe', async () => {
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: 'Presencial', tipo: null, ciudad: 'Cali', costo_maximo: null }) },
    });

    expect(await analizarPregunta('medicina presencial en Cali')).toEqual({
      filtros: { modalidad: 'Presencial' },
      noDisponibles: [{ filtro: 'ciudad', pedido: 'Cali', disponibles: ['Bogotá', 'Medellín'] }],
      avisos: [],
      fueraDeTema: false,
    });
  });

  test('descarta una ciudad que el modelo dedujo del tema y la pregunta no nombra', async () => {
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: null, tipo: null, ciudad: 'Bogotá', costo_maximo: null }) },
    });

    expect(await analizarPregunta('quiero cuidar enfermos')).toEqual({
      filtros: {}, noDisponibles: [], avisos: [], fueraDeTema: false,
    });
  });

  test('datos reales: "Bogotá" encuentra "Bogotá D.C." y "técnicos" el tipo Técnica', async () => {
    mockRpc.mockResolvedValue({
      data: { modalidad: ['Presencial', 'Virtual'], tipo: ['Técnica', 'Tecnológica', 'Universidad'],
        ciudad: ['Bogotá D.C.', 'Medellín'], hay_costos: false },
      error: null,
    });
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: null, tipo: null, ciudad: 'Bogotá', costo_maximo: null }) },
    });

    expect(await analizarPregunta('programas técnicos en Bogotá')).toEqual({
      filtros: { tipo: 'Técnica', ciudad: 'Bogotá D.C.' }, noDisponibles: [], avisos: [], fueraDeTema: false,
    });
  });

  test('marca como fuera de tema lo que no es para elegir qué estudiar', async () => {
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: null, tipo: null, ciudad: null, costo_maximo: null, sobre_estudios: false }) },
    });
    expect((await analizarPregunta('qué hora es')).fueraDeTema).toBe(true);
  });

  test('si la BD no tiene costos, quita el filtro de precio y avisa', async () => {
    mockRpc.mockResolvedValue({ data: { ...VALORES, hay_costos: false }, error: null });
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: null, tipo: null, ciudad: null, costo_maximo: 0 }) },
    });

    const { filtros, avisos } = await analizarPregunta('algo gratis de salud');
    expect(filtros).toEqual({});
    expect(avisos).toEqual(['Todavía no tenemos los costos de matrícula guardados, así que no puedo filtrar por precio.']);
  });

  test('descarta la modalidad que el modelo agregó sin que la pregunta la pida', async () => {
    mockOllama.mockResolvedValue({
      message: { content: JSON.stringify({ modalidad: 'Virtual', tipo: 'Técnico', ciudad: 'Medellín', costo_maximo: 0 }) },
    });

    expect(await extraerFiltros('programas técnicos gratis en Medellín para trabajar en el campo'))
      .toEqual({ tipo: 'Técnico', ciudad: 'Medellín', costo_maximo: 0 });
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
