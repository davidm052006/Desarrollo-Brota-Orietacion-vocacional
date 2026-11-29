// RAG sobre `programas`: prueba los 3 pasos sin red.
// - El modelo de embeddings y Supabase están simulados (no se descarga nada
//   ni se toca la BD).
// - Claude está simulado: se verifica QUÉ se le envía (contexto con los
//   programas recuperados) y cómo se lee su respuesta.

const mockRpc = jest.fn();
jest.mock('../../src/config/supabase', () => ({ rpc: (...args) => mockRpc(...args) }));

const mockGenerar = jest.fn();
jest.mock('../../src/rag/embeddings', () => ({
  ...jest.requireActual('../../src/rag/embeddings'),
  generarEmbeddings: (...args) => mockGenerar(...args),
}));

const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => {
  const Anthropic = jest.fn(() => ({ beta: { messages: { create: mockCreate } } }));
  return Anthropic;
});

const { textoPrograma, aVectorPg } = jest.requireActual('../../src/rag/embeddings');
const { buscarProgramas, armarContexto, preguntar, MODELO_LLM } = require('../../src/rag/ragProgramas');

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

beforeEach(() => {
  mockRpc.mockReset();
  mockGenerar.mockReset().mockResolvedValue([[0.1, 0.2, 0.3]]);
  mockCreate.mockReset();
});

describe('embeddings · helpers', () => {
  test('textoPrograma incluye los campos con datos y omite los vacíos', () => {
    const texto = textoPrograma({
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
    expect(aVectorPg([0.5, -1, 2])).toBe('[0.5,-1,2]');
  });
});

describe('buscarProgramas (recuperar)', () => {
  test('convierte la pregunta en vector y llama a match_programas', async () => {
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });

    const programas = await buscarProgramas('quiero cuidar enfermos', { cantidad: 3, umbral: 0.3 });

    expect(mockGenerar).toHaveBeenCalledWith(['quiero cuidar enfermos']);
    expect(mockRpc).toHaveBeenCalledWith('match_programas', {
      query_embedding: '[0.1,0.2,0.3]',
      match_count: 3,
      umbral: 0.3,
    });
    expect(programas).toEqual([ENFERMERIA]);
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

  test('incluye nombre, institución, ciudad y costo', () => {
    const contexto = armarContexto([ENFERMERIA]);
    expect(contexto).toContain('<programa indice="1">');
    expect(contexto).toContain('Nombre: Auxiliar de Enfermería');
    expect(contexto).toContain('Institución: Centro Técnico Demo (Medellín)');
    expect(contexto).toMatch(/Costo de matrícula: \$1.200.000/);
    expect(contexto).not.toContain('Requisitos');
  });
});

describe('preguntar (generar)', () => {
  test('envía los programas recuperados a Claude y devuelve su texto', async () => {
    mockRpc.mockResolvedValue({ data: [ENFERMERIA], error: null });
    mockCreate.mockResolvedValue({
      stop_reason: 'end_turn',
      content: [
        { type: 'thinking', thinking: '' },
        { type: 'text', text: 'Te sirve Auxiliar de Enfermería en el Centro Técnico Demo.' },
      ],
    });

    const { respuesta, programas } = await preguntar('quiero cuidar enfermos');

    expect(respuesta).toBe('Te sirve Auxiliar de Enfermería en el Centro Técnico Demo.');
    expect(programas).toEqual([ENFERMERIA]);

    const peticion = mockCreate.mock.calls[0][0];
    expect(peticion.model).toBe(MODELO_LLM);
    expect(peticion.system).toMatch(/ÚNICAMENTE/);
    expect(peticion.messages[0].content).toContain('Nombre: Auxiliar de Enfermería');
    expect(peticion.messages[0].content).toContain('Pregunta del estudiante: quiero cuidar enfermos');
  });

  test('si Claude rechaza, devuelve un mensaje fijo', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    mockCreate.mockResolvedValue({ stop_reason: 'refusal', content: [] });

    const { respuesta } = await preguntar('algo');
    expect(respuesta).toBe('No puedo responder esa pregunta.');
  });
});
