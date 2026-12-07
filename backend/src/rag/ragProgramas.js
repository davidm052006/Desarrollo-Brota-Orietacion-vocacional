// ============================================================
// RAG · Programas
// Los 3 pasos del RAG sobre la tabla `programas`:
//   1. Pregunta -> vector con bge-m3 (embeddings.js)
//      Pregunta -> filtros SQL con llama3.2:3b (filtrosSql.js)
//   2. RECUPERAR: búsqueda HÍBRIDA en una sola consulta SQL
//      (WHERE con los filtros + ORDER BY por similitud de embeddings)
//   3. GENERAR: un modelo redacta la respuesta usando SOLO esos programas
//      y cita de qué programa sale cada dato.
//
// Toda la configuración (modelos, top-k, umbral, filtros) está en config.js.
// ============================================================
const Anthropic = require('@anthropic-ai/sdk');
const supabase = require('../config/supabase');
const config = require('./config');
const { generarEmbeddings, aVectorPg, llamarOllama } = require('./embeddings');
const { extraerFiltros, aParametrosSql } = require('./filtrosSql');

const MODELO_OLLAMA = config.generador.ollama;
const MODELO_CLAUDE = config.generador.claude;

const INSTRUCCIONES = `Eres el orientador vocacional de Brota, una plataforma para estudiantes de colegio en Colombia.
Respondes preguntas sobre programas académicos usando ÚNICAMENTE los programas que vienen dentro de <programas>.
- Si ningún programa responde la pregunta, dilo con claridad y no inventes programas, costos, duraciones ni instituciones.
- Describe cada programa solo con lo que dice su descripción: no agregues materias, habilidades ni detalles que no aparezcan ahí.
- Recomienda solo los programas que de verdad sirven para la pregunta; ignora los demás.
- Cada vez que uses un programa, cita su número entre corchetes, por ejemplo [1].
- Menciona cada programa por su nombre y su institución.
- Responde en español, con un tono cercano y en máximo ${config.generador.maxPalabras} palabras.`;

/**
 * Paso 2: búsqueda híbrida. Los filtros SQL y el vector de la pregunta
 * van en la MISMA llamada a match_programas.
 * @param {string} pregunta
 * @param {{cantidad?: number, umbral?: number, filtros?: Object, vector?: number[]}} opciones
 *   `vector`: el embedding de la pregunta si ya se calculó (rag:demo lo
 *   reutiliza para comparar con y sin filtros sin llamar dos veces a bge-m3)
 * @returns {Promise<Array>} programas con su `similitud` (0 a 1)
 */
async function buscarProgramas(pregunta, opciones = {}) {
  const {
    cantidad = config.busqueda.cantidad,
    umbral = config.busqueda.umbral,
    filtros = {},
  } = opciones;
  const vector = opciones.vector ?? (await generarEmbeddings([pregunta]))[0];
  const { data, error } = await supabase.rpc(config.busqueda.funcion, {
    query_embedding: aVectorPg(vector),
    match_count: cantidad,
    umbral,
    ...aParametrosSql(filtros),
  });
  if (error) throw new Error(`${config.busqueda.funcion} falló: ${error.message}`);
  return data;
}

/** Convierte los programas recuperados en el contexto que lee el modelo. */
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
    return `<programa numero="${i + 1}">\n${campos.join('\n')}\n</programa>`;
  });
  return `<programas>\n${bloques.join('\n')}\n</programas>`;
}

function mensajeUsuario(pregunta, programas) {
  return `${armarContexto(programas)}\n\nPregunta del estudiante: ${pregunta}`;
}

/** Paso 3 con llama3.2:3b (Ollama, local). */
async function redactarConOllama(pregunta, programas) {
  const data = await llamarOllama('/api/chat', {
    model: MODELO_OLLAMA,
    stream: false,
    // Temperatura baja: que se pegue a los datos y no invente
    options: { temperature: config.generador.temperatura },
    messages: [
      { role: 'system', content: INSTRUCCIONES },
      { role: 'user', content: mensajeUsuario(pregunta, programas) },
    ],
  });
  return data.message.content.trim();
}

/** Paso 3 con Claude (necesita ANTHROPIC_API_KEY). */
async function redactarConClaude(pregunta, programas) {
  const cliente = new Anthropic();
  const mensaje = await cliente.beta.messages.create({
    model: MODELO_CLAUDE,
    max_tokens: 16000,
    // Pregunta corta con datos ya recuperados: no necesita pensar mucho
    output_config: { effort: 'low' },
    // Si el modelo rechaza la petición, la API la reintenta con otro modelo
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: INSTRUCCIONES,
    messages: [{ role: 'user', content: mensajeUsuario(pregunta, programas) }],
  });

  if (mensaje.stop_reason === 'refusal') return 'No puedo responder esa pregunta.';

  return mensaje.content
    .filter((bloque) => bloque.type === 'text')
    .map((bloque) => bloque.text)
    .join('\n')
    .trim();
}

/** Qué modelo redacta: Claude si hay clave, si no llama3.2:3b. */
function modeloGenerador() {
  return process.env.ANTHROPIC_API_KEY ? MODELO_CLAUDE : MODELO_OLLAMA;
}

/**
 * Paso 3: redacta la respuesta con el modelo que corresponda.
 * @returns {Promise<{respuesta: string, modelo: string}>}
 */
async function redactar(pregunta, programas) {
  const modelo = modeloGenerador();
  const respuesta = modelo === MODELO_CLAUDE
    ? await redactarConClaude(pregunta, programas)
    : await redactarConOllama(pregunta, programas);
  return { respuesta, modelo };
}

/**
 * RAG completo: extrae filtros SQL, recupera (híbrido) y redacta.
 * @param {string} pregunta
 * @param {{sinFiltros?: boolean}} opciones
 * @returns {Promise<{respuesta: string, programas: Array, filtros: Object, modelo: string}>}
 */
async function preguntar(pregunta, opciones = {}) {
  const filtros = opciones.sinFiltros ? {} : await extraerFiltros(pregunta);
  const programas = await buscarProgramas(pregunta, { ...opciones, filtros });
  const { respuesta, modelo } = await redactar(pregunta, programas);
  return { respuesta, programas, filtros, modelo };
}

module.exports = {
  INSTRUCCIONES,
  buscarProgramas,
  armarContexto,
  mensajeUsuario,
  redactar,
  preguntar,
  modeloGenerador,
  MODELO_OLLAMA,
  MODELO_CLAUDE,
};
