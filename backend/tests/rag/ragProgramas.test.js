// RAG sobre `programas`: prueba los 3 pasos sin red.
// - Ollama (bge-m3 y llama3.2:3b), Supabase y Claude están simulados:
//   no se descarga nada ni se toca la BD.
// - Se verifica QUÉ se envía en cada paso y cómo se lee la respuesta.

const mockRpc = jest.fn();
jest.mock('../../src/config/supabase', () => ({ rpc: (...args) => mockRpc(...args) }));

const mockGenerar = jest.fn();
const mockOllama = jest.fn();
jest.mock('../../src/rag/embeddings', () => ({
  ...jest.requireActual('../../src/rag/embeddings'),
  generarEmbeddings: (...args) => mockGenerar(...args),
  llamarOllama: (...args) => mockOllama(...args),
}));

const mockExtraer = jest.fn();
jest.mock('../../src/rag/filtrosSql', () => ({
  ...jest.requireActual('../../src/rag/filtrosSql'),
  extraerFiltros: (...args) => mockExtraer(...args),
}));

const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => {
  const Anthropic = jest.fn(() => ({ beta: { messages: { create: mockCreate } } }));
  return Anthropic;
});

const embeddingsReal = jest.requireActual('../../src/rag/embeddings');
const {
  buscarProgramas, armarContexto, mensajeUsuario, redactar, preguntar, modeloGenerador,
  MODELO_OLLAMA, MODELO_CLAUDE,
} = require('../../src/rag/ragProgramas');

const ENFERMERIA = {
  id: 'p1',
  nombre: 'Auxiliar de Enfermería',
  tipo: 'Técnico',
  area_academica: 'Salud',
  duracion: '3 semestres',
  modalidad: 'Presencial',
  descripcion: 'Cuidado básico de pacientes.',
  requisitos: null,
  costo_matricula: 1200000,
  institucion: 'Centro Técnico Demo',
  ciudad: 'Medellín',
  similitud: 0.61,
};

const claveOriginal = process.env.ANTHROPIC_API_KEY;

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  mockRpc.mockReset();
  mockGenerar.mockReset().mockResolvedValue([[0.1, 0.2, 0.3]]);
  mockOllama.mockReset();
  mockExtraer.mockReset().mockResolvedValue({});
  mockCreate.mockReset();
});

afterAll(() => {
  if (claveOriginal === undefined) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = claveOriginal;
});

describe('embeddings · helpers', () => {
  test('textoPrograma incluye los campos con datos y omite los vacíos', () => {
    const texto = embeddingsReal.textoPrograma({
      nombre: 'Medicina',
      tipo: 'Pregrado',
      area_academica: null,
      modalidad: 'Presencial',
      instituciones: { nombre: 'Instituto Demo', ciudad: 'Bogotá' },
      descripcion: 'Formación de médicos.',
    });
    expect(texto).toBe(
      'Programa: Medicina. Tipo: Pregrado. Modalidad: Presencial. Institución: Instituto Demo. Ciudad: Bogotá. Descripción: Formación de médicos.',
    );
  });

  test('aVectorPg usa el formato de pgvector', () => {
    expect(embeddingsReal.aVectorPg([0.5, -1, 2])).toBe('[0.5,-1,2]');
  });
});

describe('embeddings · llamadas a Ollama', () => {
  const fetchOriginal = global.fetch;
  afterEach(() => { global.fetch = fetchOriginal; });

  test('generarEmbeddings pide bge-m3 a /api/embed', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ embeddings: [[1, 0], [0, 1]] }),
    });

    const vectores = await embeddingsReal.generarEmbeddings(['a', 'b']);

    expect(vectores).toEqual([[1, 0], [0, 1]]);
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/embed$/);
    expect(JSON.parse(init.body)).toEqual({ model: 'bge-m3', input: ['a', 'b'] });
  });

  test('explica si Ollama no está abierto', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(embeddingsReal.generarEmbeddings(['a'])).rejects.toThrow('¿Está abierto?');
  });

  test('explica cómo descargar un modelo que falta', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404, text: async () => 'not found' });
    await expect(embeddingsReal.generarEmbeddings(['a'])).rejects.toThrow('ollama pull bge-m3');
  });

  test('propaga otros errores de Ollama', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'boom' });
    await expect(embeddingsReal.generarEmbeddings(['a'])).rejects.toThrow('Ollama respondió 500: boom');
  });
});

describe('buscarProgramas (recuperar)', () => {
  test('convierte la pregunta en vector y llama a match_programas', async () => {
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });

    const programas = await buscarProgramas('quiero cuidar enfermos');

    expect(mockGenerar).toHaveBeenCalledWith(['quiero cuidar enfermos']);
    expect(mockRpc).toHaveBeenCalledWith('match_programas', {
      query_embedding: '[0.1,0.2,0.3]',
      match_count: 3,
      umbral: 0.3,
    });
    expect(programas).toEqual([ENFERMERIA]);
  });

  test('búsqueda híbrida: los filtros SQL van en la misma llamada que el vector', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });

    await buscarProgramas('algo virtual y gratis en Medellín', {
      filtros: { modalidad: 'Virtual', ciudad: 'Medellín', costo_maximo: 0 },
    });

    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith('match_programas', {
      query_embedding: '[0.1,0.2,0.3]',
      match_count: 3,
      umbral: 0.3,
      filtro_modalidad: 'Virtual',
      filtro_ciudad: 'Medellín',
      costo_maximo: 0,
    });
  });

  test('si ya viene el vector, no vuelve a llamar a bge-m3 (lo usa rag:demo)', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });

    await buscarProgramas('algo', { vector: [0.9, 0.8] });

    expect(mockGenerar).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith('match_programas', expect.objectContaining({
      query_embedding: '[0.9,0.8]',
    }));
  });

  test('propaga el error de la base de datos', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'función no existe' } });
    await expect(buscarProgramas('x')).rejects.toThrow('match_programas falló: función no existe');
  });
});

describe('armarContexto', () => {
  test('sin programas lo dice explícitamente', () => {
    expect(armarContexto([])).toContain('(ninguno coincide)');
  });

  test('numera los programas e incluye institución, ciudad y costo', () => {
    const contexto = armarContexto([ENFERMERIA]);
    expect(contexto).toContain('<programa numero="1">');
    expect(contexto).toContain('Nombre: Auxiliar de Enfermería');
    expect(contexto).toContain('Institución: Centro Técnico Demo (Medellín)');
    expect(contexto).toMatch(/Costo de matrícula: \$1.200.000/);
    expect(contexto).not.toContain('Requisitos');
  });
});

describe('preguntar (generar)', () => {
  test('extrae los filtros SQL de la pregunta y los usa en la búsqueda', async () => {
    mockExtraer.mockResolvedValue({ tipo: 'Técnico', ciudad: 'Medellín' });
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockOllama.mockResolvedValue({ message: { content: 'Te sirve [1].' } });

    const { filtros } = await preguntar('programas técnicos en Medellín');

    expect(mockExtraer).toHaveBeenCalledWith('programas técnicos en Medellín');
    expect(filtros).toEqual({ tipo: 'Técnico', ciudad: 'Medellín' });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ filtro_tipo: 'Técnico', filtro_ciudad: 'Medellín' });
  });

  test('con sinFiltros no extrae filtros: solo embeddings', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    mockOllama.mockResolvedValue({ message: { content: 'Nada.' } });

    const { filtros } = await preguntar('algo', { sinFiltros: true });

    expect(mockExtraer).not.toHaveBeenCalled();
    expect(filtros).toEqual({});
  });

  test('sin clave redacta llama3.2:3b con los programas recuperados', async () => {
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockOllama.mockResolvedValue({ message: { content: ' Te sirve Auxiliar de Enfermería [1]. ' } });

    const { respuesta, programas, modelo } = await preguntar('quiero cuidar enfermos');

    expect(modelo).toBe(MODELO_OLLAMA);
    expect(respuesta).toBe('Te sirve Auxiliar de Enfermería [1].');
    expect(programas).toEqual([ENFERMERIA]);
    expect(mockCreate).not.toHaveBeenCalled();

    const [ruta, cuerpo] = mockOllama.mock.calls[0];
    expect(ruta).toBe('/api/chat');
    expect(cuerpo.model).toBe('llama3.2:3b');
    expect(cuerpo.stream).toBe(false);
    expect(cuerpo.messages[0]).toEqual({ role: 'system', content: expect.stringMatching(/ÚNICAMENTE/) });
    expect(cuerpo.messages[1].content).toContain('Nombre: Auxiliar de Enfermería');
    expect(cuerpo.messages[1].content).toContain('Pregunta del estudiante: quiero cuidar enfermos');
  });

  test('con ANTHROPIC_API_KEY redacta Claude', async () => {
    process.env.ANTHROPIC_API_KEY = 'clave-de-prueba';
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockCreate.mockResolvedValue({
      stop_reason: 'end_turn',
      content: [
        { type: 'thinking', thinking: '' },
        { type: 'text', text: 'Te sirve Auxiliar de Enfermería [1].' },
      ],
    });

    const { respuesta, modelo } = await preguntar('quiero cuidar enfermos');

    expect(modeloGenerador()).toBe(MODELO_CLAUDE);
    expect(modelo).toBe(MODELO_CLAUDE);
    expect(respuesta).toBe('Te sirve Auxiliar de Enfermería [1].');
    expect(mockOllama).not.toHaveBeenCalled();
    expect(mockCreate.mock.calls[0][0].model).toBe(MODELO_CLAUDE);
  });

  test('si Claude rechaza, devuelve un mensaje fijo', async () => {
    process.env.ANTHROPIC_API_KEY = 'clave-de-prueba';
    mockRpc.mockResolvedValue({ data: [], error: null });
    mockCreate.mockResolvedValue({ stop_reason: 'refusal', content: [] });

    const { respuesta } = await preguntar('algo');
    expect(respuesta).toBe('No puedo responder esa pregunta.');
  });
});

describe('redactar (paso 3 por separado, lo usa rag:demo)', () => {
  test('redacta sin volver a buscar ni extraer filtros', async () => {
    mockOllama.mockResolvedValue({ message: { content: 'Te sirve [1].' } });

    const resultado = await redactar('quiero cuidar enfermos', [ENFERMERIA]);

    expect(resultado).toEqual({ respuesta: 'Te sirve [1].', modelo: MODELO_OLLAMA });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockExtraer).not.toHaveBeenCalled();
    expect(mockOllama.mock.calls[0][1].messages[1].content)
      .toBe(mensajeUsuario('quiero cuidar enfermos', [ENFERMERIA]));
  });
});
