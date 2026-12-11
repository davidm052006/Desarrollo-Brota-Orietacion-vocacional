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

const mockAnalizar = jest.fn();
const mockValores = jest.fn();
jest.mock('../../src/rag/filtrosSql', () => ({
  ...jest.requireActual('../../src/rag/filtrosSql'),
  analizarPregunta: (...args) => mockAnalizar(...args),
  obtenerValores: (...args) => mockValores(...args),
}));

const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => {
  const Anthropic = jest.fn(() => ({ beta: { messages: { create: mockCreate } } }));
  return Anthropic;
});

const embeddingsReal = jest.requireActual('../../src/rag/embeddings');
const {
  buscarProgramas, armarContexto, mensajeUsuario, redactar, preguntar, modeloGenerador,
  MODELO_OLLAMA, MODELO_CLAUDE, SIN_MODELO, respuestaAnclada, INSTRUCCIONES, completarOmitidos,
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
  contraste: 0.15,
};

const claveOriginal = process.env.ANTHROPIC_API_KEY;

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  mockRpc.mockReset();
  mockGenerar.mockReset().mockResolvedValue([[0.1, 0.2, 0.3]]);
  mockOllama.mockReset();
  mockAnalizar.mockReset().mockResolvedValue({ filtros: {}, noDisponibles: [] });
  mockCreate.mockReset();
  // Áreas como las guarda la sincronización: se muestran legibles
  mockValores.mockReset().mockResolvedValue({ areas: ['salud', 'ambiental'] });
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
      match_count: 15,
      umbral: 0.35,
      contraste_minimo: 0.08,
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
      match_count: 15,
      umbral: 0.35,
      contraste_minimo: 0.08,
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
    expect(contexto).toContain('<programa numero="1">\nNombre: Auxiliar de Enfermería');
    expect(contexto).toContain('Institución: Centro Técnico Demo (Medellín)');
    expect(contexto).toMatch(/Costo de matrícula: \$1.200.000/);
    expect(contexto).not.toContain('Requisitos');
  });

  test('las instrucciones piden respetar el orden y el número de cada programa', () => {
    expect(INSTRUCCIONES).toMatch(/mismo orden/);
    expect(INSTRUCCIONES).toMatch(/No los reordenes ni los renumeres/);
    expect(INSTRUCCIONES).toMatch(/modalidad .* es la forma de estudiar, no el tema/);
  });
});

describe('preguntar (generar)', () => {
  test('extrae los filtros SQL de la pregunta y los usa en la búsqueda', async () => {
    mockAnalizar.mockResolvedValue({ filtros: { tipo: 'Técnico', ciudad: 'Medellín' }, noDisponibles: [] });
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockOllama.mockResolvedValue({ message: { content: 'Te sirve [1].' } });

    const { filtros } = await preguntar('programas técnicos en Medellín');

    expect(mockAnalizar).toHaveBeenCalledWith('programas técnicos en Medellín');
    expect(filtros).toEqual({ tipo: 'Técnico', ciudad: 'Medellín' });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ filtro_tipo: 'Técnico', filtro_ciudad: 'Medellín' });
  });

  test('con sinFiltros no extrae filtros: solo embeddings', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    mockOllama.mockResolvedValue({ message: { content: 'Nada.' } });

    const { filtros } = await preguntar('algo', { sinFiltros: true });

    expect(mockAnalizar).not.toHaveBeenCalled();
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
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockCreate.mockResolvedValue({ stop_reason: 'refusal', content: [] });

    const { respuesta } = await preguntar('algo');
    expect(respuesta).toBe('No puedo responder esa pregunta.');
  });
});

describe('preguntas que deben salir "mal"', () => {
  test('sin programas recuperados no llama a ningún modelo: responde un texto fijo', async () => {
    process.env.ANTHROPIC_API_KEY = 'clave-de-prueba';
    mockRpc.mockResolvedValue({ data: [], error: null });

    const { respuesta, programas, modelo } = await preguntar('qué hora es');

    expect(programas).toEqual([]);
    expect(modelo).toBe(SIN_MODELO);
    expect(respuesta).toBe('Por ahora no tenemos programas de eso guardados en Brota, así que no te puedo '
      + 'recomendar uno. Las áreas que sí tenemos son: Ambiente, agro, veterinaria e ingenierías de la tierra, Salud. '
      + 'Pregúntame por alguna de ellas.');
    expect(mockOllama).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('si el modelo inventa un programa junto a la cita, usa la lista con datos reales', async () => {
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockOllama.mockResolvedValue({
      message: {
        content: 'Auxiliar de Enfermería no es una opción real. Te recomiendo Enfermería de la Universidad de Antioquia [1].',
      },
    });

    const { respuesta, modelo } = await preguntar('quiero cuidar enfermos');

    expect(modelo).toBe(`${MODELO_OLLAMA} → respaldo (respuesta no anclada)`);
    expect(respuesta).toContain('[1] Auxiliar de Enfermería — Centro Técnico Demo, Medellín');
    expect(respuesta).not.toContain('Antioquia');
  });

  test('respuestaAnclada exige citas válidas junto al nombre del programa', () => {
    expect(respuestaAnclada('Te sirve Auxiliar de Enfermería [1].', [ENFERMERIA])).toBe(true);
    expect(respuestaAnclada('Te sirve Auxiliar de Enfermería.', [ENFERMERIA])).toBe(false); // sin cita
    expect(respuestaAnclada('Mira Auxiliar de Enfermería [2].', [ENFERMERIA])).toBe(false); // [2] no existe
    expect(respuestaAnclada('Mira Medicina en la Nacional [1].', [ENFERMERIA])).toBe(false); // otro programa
  });

  test('respuestaAnclada rechaza listas con viñetas y números cruzados', () => {
    // Caso real con "quiero estudiar cocina": el modelo reordenó la lista
    const cocina = [
      { ...ENFERMERIA, nombre: 'Profesional en Gastronomia y Cocina', institucion: 'CORPORACION COLEGIATURA COLOMBIANA' },
      { ...ENFERMERIA, nombre: 'Tecnico Profesional en Cocina', institucion: 'UNITECNAR' },
      { ...ENFERMERIA, nombre: 'Profesional Gastronomo', institucion: 'UNIVERSIDAD ECCI' },
    ];
    const cruzada = 'Te recomiendo:\n\n'
      + '* [1] Tecnico Profesional en Cocina, UNITECNAR\n'
      + '* [2] Profesional Gastronomo, UNIVERSIDAD ECCI\n'
      + '* [3] Profesional en Gastronomia y Cocina, CORPORACION COLEGIATURA COLOMBIANA';
    expect(respuestaAnclada(cruzada, cocina)).toBe(false);
    const correcta = 'Te recomiendo:\n\n'
      + '* [1] Profesional en Gastronomia y Cocina, CORPORACION COLEGIATURA COLOMBIANA\n'
      + '* [2] Tecnico Profesional en Cocina, UNITECNAR\n'
      + '* [3] Profesional Gastronomo, UNIVERSIDAD ECCI';
    expect(respuestaAnclada(correcta, cocina)).toBe(true);
    // Varias citas en una misma frase: cada una junto a su propio nombre
    expect(respuestaAnclada('Mira Profesional Gastronomo [3] y Tecnico Profesional en Cocina [2].', cocina)).toBe(true);
    expect(respuestaAnclada('Mira Profesional Gastronomo [2] y Tecnico Profesional en Cocina [3].', cocina)).toBe(false);
  });

  test('completarOmitidos agrega con datos de la BD los programas que el modelo se saltó', () => {
    // Caso real con "me gusta dibujar": llama solo recomendó el [1]
    const dibujo = [
      { ...ENFERMERIA, nombre: 'Diseñador Interactivo', institucion: 'FUNDACION UNIVERSITARIA BELLAS ARTES' },
      { ...ENFERMERIA, nombre: 'Diseñador Gráfico', institucion: 'UNIVERSIDAD CATÓLICA LUIS AMIGÓ' },
      { ...ENFERMERIA, nombre: 'Diseñador Gráfico', institucion: 'INSTITUCIÓN UNIVERSITARIA PASCUAL BRAVO' },
    ];
    const completa = completarOmitidos('Te sirve [1] Diseñador Interactivo.', dibujo);
    expect(completa).toContain('Otras opciones que encontré:');
    expect(completa).toContain('[2] Diseñador Gráfico — UNIVERSIDAD CATÓLICA LUIS AMIGÓ');
    expect(completa).toContain('[3] Diseñador Gráfico — INSTITUCIÓN UNIVERSITARIA PASCUAL BRAVO');
    expect(completa).not.toContain('[1] Diseñador Interactivo —');
    // Si ya citó todos, no cambia nada
    const todas = '[1] Diseñador Interactivo, [2] Diseñador Gráfico y [3] Diseñador Gráfico.';
    expect(completarOmitidos(todas, dibujo)).toBe(todas);
  });

  test('respuestaAnclada rechaza precios inventados cuando no hay costos', () => {
    const sinCosto = { ...ENFERMERIA, costo_matricula: null };
    expect(respuestaAnclada('Para algo gratis, Auxiliar de Enfermería [1].', [sinCosto])).toBe(false);
    expect(respuestaAnclada('Te sirve Auxiliar de Enfermería [1].', [sinCosto])).toBe(true);
  });

  test('buscarProgramas quita filas repetidas (mismo programa e institución)', async () => {
    const otraSede = { ...ENFERMERIA, id: 'p2', institucion: 'Otra Institución' };
    mockRpc.mockResolvedValue({ data: [ENFERMERIA, { ...ENFERMERIA, id: 'p1b' }, otraSede], error: null });

    expect((await buscarProgramas('enfermería')).map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  test('respuestaAnclada rechaza respuestas que niegan los programas recibidos', () => {
    expect(respuestaAnclada(
      'Lo siento, pero no hay programas que se ajusten. Sin embargo, Auxiliar de Enfermería [1] te sirve.', [ENFERMERIA],
    )).toBe(false);
    expect(respuestaAnclada(
      'Auxiliar de Enfermería no es una opción en Brota. Sin embargo, Auxiliar de Enfermería [1] podría servirte.', [ENFERMERIA],
    )).toBe(false);
  });

  test('si no puede leer las áreas, responde igual sin la lista', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    mockValores.mockRejectedValue(new Error('sin permiso'));

    const { respuesta } = await preguntar('quiero estudiar veterinaria');
    expect(respuesta).toBe('Por ahora no tenemos programas de eso guardados en Brota, así que no te puedo recomendar uno.');
  });

  test('pregunta fuera de tema: no busca y explica para qué sirve', async () => {
    mockAnalizar.mockResolvedValue({ filtros: {}, noDisponibles: [], avisos: [], fueraDeTema: true });

    const { respuesta, programas, modelo } = await preguntar('recomiéndame una película');

    expect(respuesta).toMatch(/^Soy el orientador de Brota/);
    expect(programas).toEqual([]);
    expect(modelo).toBe(SIN_MODELO);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockOllama).not.toHaveBeenCalled();
  });

  test('si pide una ciudad que no existe, lo dice y no busca en otras ciudades', async () => {
    mockAnalizar.mockResolvedValue({
      filtros: { modalidad: 'Presencial' },
      noDisponibles: [{ filtro: 'ciudad', pedido: 'Cali', disponibles: ['Bogotá', 'Medellín'] }],
    });

    const { respuesta, programas, modelo } = await preguntar('medicina presencial en Cali');

    expect(respuesta).toBe('No hay programas con ciudad "Cali" en Brota. Por ahora hay en: Bogotá, Medellín.');
    expect(programas).toEqual([]);
    expect(modelo).toBe(SIN_MODELO);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockOllama).not.toHaveBeenCalled();
  });
});

describe('redactar (paso 3 por separado, lo usa rag:demo)', () => {
  test('redacta sin volver a buscar ni extraer filtros', async () => {
    mockOllama.mockResolvedValue({ message: { content: 'Te sirve Auxiliar de Enfermería [1].' } });

    const resultado = await redactar('quiero cuidar enfermos', [ENFERMERIA]);

    expect(resultado).toEqual({ respuesta: 'Te sirve Auxiliar de Enfermería [1].', modelo: MODELO_OLLAMA });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockAnalizar).not.toHaveBeenCalled();
    expect(mockOllama.mock.calls[0][1].messages[1].content)
      .toBe(mensajeUsuario('quiero cuidar enfermos', [ENFERMERIA]));
  });
});
