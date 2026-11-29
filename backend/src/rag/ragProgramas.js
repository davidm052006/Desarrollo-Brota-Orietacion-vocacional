// ============================================================
// RAG · Programas
// Los 3 pasos del RAG sobre la tabla `programas`:
//   1. Pregunta -> vector (embeddings.js)
//   2. RECUPERAR: los programas más parecidos (función SQL match_programas)
//   3. GENERAR: Claude responde usando SOLO esos programas
// ============================================================
const Anthropic = require('@anthropic-ai/sdk');
const supabase = require('../config/supabase');
const { generarEmbeddings, aVectorPg } = require('./embeddings');

const MODELO_LLM = 'claude-opus-5-5';

const INSTRUCCIONES = `Eres el orientador vocacional de Brota, una plataforma para estudiantes de colegio en Colombia.
Respondes preguntas sobre programas académicos usando ÚNICAMENTE los programas que vienen dentro de <programas>.
- Si ningún programa responde la pregunta, dilo con claridad y no inventes programas, costos, duraciones ni instituciones.
- Menciona cada programa por su nombre y su institución.
- Responde en español, con un tono cercano y en máximo 150 palabras.`;

/**
 * Paso 1 y 2: busca los programas más parecidos a la pregunta.
 * @returns {Promise<Array>} programas con su `similitud` (0 a 1)
 */
async function buscarProgramas(pregunta, { cantidad = 5, umbral = 0.2 } = {}) {
  const [vector] = await generarEmbeddings([pregunta]);
  const { data, error } = await supabase.rpc('match_programas', {
    query_embedding: aVectorPg(vector),
    match_count: cantidad,
    umbral,
  });
  if (error) throw new Error(`match_programas falló: ${error.message}`);
  return data;
}

/** Convierte los programas recuperados en el contexto que lee Claude. */
function armarContexto(programas) {
  if (programas.length === 0) return '<programas>\n(ninguno coincide)\n</programas>';
  const bloques = programas.map((p, i) => {
    const campos = [
      `Nombre: ${p.nombre}`,
      p.institucion && `Institución: ${p.institucion}${p.ciudad ? ` (${p.ciudad})` : ''}`,
      p.tipo && `Tipo: ${p.tipo}`,
      p.area_academica && `Área: ${p.area_academica}`,
      p.modalidad && `Modalidad: ${p.modalidad}`,
      p.duracion && `Duración: ${p.duracion}`,
      p.costo_matricula != null && `Costo de matrícula: $${p.costo_matricula.toLocaleString('es-CO')}`,
      p.descripcion && `Descripción: ${p.descripcion}`,
      p.requisitos && `Requisitos: ${p.requisitos}`,
    ].filter(Boolean);
    return `<programa indice="${i + 1}">\n${campos.join('\n')}\n</programa>`;
  });
  return `<programas>\n${bloques.join('\n')}\n</programas>`;
}

/**
 * Paso 3: Claude genera la respuesta con los programas recuperados.
 * @returns {Promise<{respuesta: string, programas: Array}>}
 */
async function preguntar(pregunta, opciones = {}) {
  const programas = await buscarProgramas(pregunta, opciones);

  const cliente = new Anthropic(); // lee ANTHROPIC_API_KEY del .env
  const mensaje = await cliente.beta.messages.create({
    model: MODELO_LLM,
    max_tokens: 16000,
    // Pregunta corta con datos ya recuperados: no necesita pensar mucho
    output_config: { effort: 'low' },
    // Si el modelo rechaza la petición, la API la reintenta con otro modelo
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: INSTRUCCIONES,
    messages: [
      {
        role: 'user',
        content: `${armarContexto(programas)}\n\nPregunta del estudiante: ${pregunta}`,
      },
    ],
  });

  if (mensaje.stop_reason === 'refusal') {
    return { respuesta: 'No puedo responder esa pregunta.', programas };
  }

  const respuesta = mensaje.content
    .filter((bloque) => bloque.type === 'text')
    .map((bloque) => bloque.text)
    .join('\n')
    .trim();

  return { respuesta, programas };
}

module.exports = { buscarProgramas, armarContexto, preguntar, MODELO_LLM };
