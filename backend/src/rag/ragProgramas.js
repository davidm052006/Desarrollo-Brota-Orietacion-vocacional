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
const {
  generarEmbeddings, aVectorPg, llamarOllama, areaLegible,
} = require('./embeddings');
const {
  analizarPregunta, aParametrosSql, mensajeNoDisponible, obtenerValores,
} = require('./filtrosSql');

const MODELO_OLLAMA = config.generador.ollama;
const MODELO_CLAUDE = config.generador.claude;
// Cuando no hay nada que recomendar se responde un texto fijo, sin modelo
const SIN_MODELO = 'respuesta fija (sin modelo)';
const MENSAJE_RECHAZO = 'No puedo responder esa pregunta.';

const INSTRUCCIONES = `Eres el orientador vocacional de Brota, una plataforma para estudiantes de colegio en Colombia.
Respondes preguntas sobre programas académicos usando ÚNICAMENTE los programas que vienen dentro de <programas>.
- Todos los programas de <programas> son reales y están en Brota: nunca digas que no existen.
- Si hay programas en <programas>, ya fueron elegidos porque se relacionan con la pregunta: recomiéndalos directamente, sin disculparte ni decir que no hay opciones.
- No nombres ninguna universidad, institución ni programa que no esté en <programas>.
- Si ningún programa responde la pregunta, dilo con claridad y no inventes programas, costos, duraciones ni instituciones.
- Describe cada programa solo con lo que dice su descripción: no agregues materias, habilidades ni detalles que no aparezcan ahí.
- Presenta TODOS los programas de <programas>, uno por línea; no te saltes ninguno.
- Si la pregunta pide una modalidad o una ciudad, menciónala en cada programa.
- La modalidad (Presencial, Virtual, A distancia) es la forma de estudiar, no el tema del programa: escribe "modalidad virtual", nunca "sistemas virtuales" ni "enfoque virtual".
- No cierres con una frase de resumen sobre los programas: termina después del último programa.
- Cada vez que uses un programa, cita su número entre corchetes, por ejemplo [1]. El número es el de <programa numero="...">; no lo cambies.
- No copies los campos de <programas> (Nombre:, Institución:, ...): redacta. Usa una línea por programa con este formato:
  [1] Nombre del programa — Institución (Ciudad), modalidad ...: una frase con lo que dice su descripción.
- Presenta los programas en el mismo orden en que vienen en <programas>: primero [1], luego [2], luego [3]. No los reordenes ni los renumeres.
- Menciona cada programa por su nombre y su institución.
- Responde en español, con un tono cercano y en máximo ${config.generador.maxPalabras} palabras.`;

/**
 * Paso 2: búsqueda híbrida. Los filtros SQL y el vector de la pregunta
 * van en la MISMA llamada a match_programas.
 * @param {string} pregunta
 * @param {{cantidad?: number, umbral?: number, contrasteMinimo?: number,
 *   filtros?: Object, vector?: number[]}} opciones
 *   `vector`: el embedding de la pregunta si ya se calculó (rag:demo lo
 *   reutiliza para comparar con y sin filtros sin llamar dos veces a bge-m3)
 * @returns {Promise<Array>} programas con su `similitud` (0 a 1) y su
 *   `contraste` (similitud menos la mediana de todos los programas)
 */
async function buscarProgramas(pregunta, opciones = {}) {
  const {
    cantidad = config.busqueda.cantidad,
    umbral = config.busqueda.umbral,
    contrasteMinimo = config.busqueda.contrasteMinimo,
    filtros = {},
  } = opciones;
  const vector = opciones.vector ?? (await generarEmbeddings([pregunta]))[0];
  const { data, error } = await supabase.rpc(config.busqueda.funcion, {
    query_embedding: aVectorPg(vector),
    // Se piden de más porque el SNIES trae filas repetidas (mismo programa
    // y misma institución); se quitan abajo y se dejan `cantidad`.
    match_count: cantidad * 5,
    umbral,
    contraste_minimo: contrasteMinimo,
    ...aParametrosSql(filtros),
  });
  if (error) throw new Error(`${config.busqueda.funcion} falló: ${error.message}`);
  const vistos = new Set();
  return data.filter((p) => {
    const clave = `${normalizar(p.nombre)}|${normalizar(p.institucion ?? '')}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  }).slice(0, cantidad);
}

/** Convierte los programas recuperados en el contexto que lee el modelo. */
function armarContexto(programas) {
  if (programas.length === 0) return '<programas>\n(ninguno coincide)\n</programas>';
  const bloques = programas.map((p, i) => {
    const campos = [
      `Nombre: ${p.nombre}`,
      p.institucion && `Institución: ${p.institucion}${p.ciudad ? ` (${p.ciudad})` : ''}`,
      p.tipo && `Tipo: ${p.tipo}`,
      p.area_academica && `Área: ${areaLegible(p.area_academica)}`,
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

  if (mensaje.stop_reason === 'refusal') return MENSAJE_RECHAZO;

  return mensaje.content
    .filter((bloque) => bloque.type === 'text')
    .map((bloque) => bloque.text)
    .join('\n')
    .trim();
}

function normalizar(s) {
  return String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

// Frases con las que el modelo niega lo que tiene enfrente
const NEGACIONES = new RegExp([
  'lo siento', 'no hay (ningun )?programas?', 'no (es|son) una opcion', 'no (es|son) (un )?programas? real',
  'no existe', 'no tengo informacion', 'no encontre', 'ficticio',
].join('|'));

/**
 * Índices de los programas cuyo nombre queda más cerca de una cita.
 * `antes` es el texto que la precede y `despues` el que la sigue (ya
 * normalizados): se mide la distancia desde el final del nombre hasta la
 * cita, o desde la cita hasta el inicio del nombre.
 * @returns {Set<number>} vacío si ningún nombre aparece a los lados
 */
function masCercanos(antes, despues, programas) {
  let mejor = Infinity;
  let indices = new Set();
  programas.forEach((p, i) => {
    const nombre = normalizar(p.nombre);
    const atras = antes.lastIndexOf(nombre);
    const adelante = despues.indexOf(nombre);
    const distancias = [
      atras >= 0 ? antes.length - (atras + nombre.length) : Infinity,
      adelante >= 0 ? adelante : Infinity,
    ];
    const d = Math.min(...distancias);
    if (d < mejor) { mejor = d; indices = new Set([i]); } else if (d === mejor && d < Infinity) indices.add(i);
  });
  return indices;
}

/**
 * Revisa que la respuesta esté anclada a los programas recuperados:
 * - cita al menos un [n] y todos los [n] existen;
 * - cada [n] está pegado al nombre de ese programa (antes o después);
 * - no habla de precios si ningún programa trae costo;
 * - no niega los programas que sí recibió ("no hay programas…
 *   Sin embargo, [1]…"), cosa que llama3.2:3b hace a veces.
 * Un modelo pequeño a veces cita [1] junto a un programa inventado
 * ("Enfermería de la Universidad de Antioquia [1]"); eso no pasa.
 */
function respuestaAnclada(respuesta, programas) {
  const texto = normalizar(respuesta);
  if (NEGACIONES.test(texto)) return false;
  // Habla de precio pero ningún programa trae costo: lo está inventando
  const sinCostos = programas.every((p) => p.costo_matricula == null);
  if (sinCostos && /gratis|gratuit|\$|costo|precio|matricula/.test(texto)) return false;
  // Frases: se corta en . ! ? y en cada salto de línea (las listas con
  // viñetas no llevan punto y quedarían todas en una sola "frase").
  const frases = respuesta.split(/(?<=[.!?])\s+|\n+/);
  let citas = 0;
  for (const frase of frases) {
    // Trozos de la frase entre una cita y otra. El programa que cuenta para
    // [n] es el nombre más cercano a la cita (justo antes o justo después),
    // no cualquiera de la frase. Así "[1] Cocina… [2] Gastronomía…" con los
    // números cruzados no pasa.
    const trozos = frase.split(/\[\d+\]/).map(normalizar);
    const numeros = [...frase.matchAll(/\[(\d+)\]/g)].map(([, n]) => Number(n));
    for (const [i, n] of numeros.entries()) {
      citas += 1;
      if (!programas[n - 1]) return false;
      if (!masCercanos(trozos[i], trozos[i + 1], programas).has(n - 1)) return false;
    }
  }
  return citas > 0;
}

/** Respuesta armada solo con datos de la BD (cuando la del modelo no es confiable). */
function respuestaDeRespaldo(programas) {
  const lineas = programas.map((p, i) => `${lineaPrograma(p, i)}${p.descripcion ? ` ${p.descripcion}` : ''}`);
  return `Esto es lo más cercano a tu pregunta que encontré en Brota:\n${lineas.join('\n')}`;
}

/** Una línea con los datos de la BD para el programa [n]. */
function lineaPrograma(p, i) {
  const donde = [p.institucion, p.ciudad].filter(Boolean).join(', ');
  const extra = [p.tipo, p.modalidad, p.duracion].filter(Boolean).join(' · ');
  return `[${i + 1}] ${p.nombre}${donde ? ` — ${donde}` : ''}${extra ? ` (${extra})` : ''}.`;
}

/**
 * Si el modelo dejó por fuera programas recuperados, los agrega al final
 * con los datos de la BD: el estudiante siempre ve todas las opciones.
 */
function completarOmitidos(respuesta, programas) {
  const citados = new Set([...respuesta.matchAll(/\[(\d+)\]/g)].map(([, n]) => Number(n)));
  const faltan = programas
    .map((p, i) => (citados.has(i + 1) ? null : lineaPrograma(p, i)))
    .filter(Boolean);
  return faltan.length ? `${respuesta}\n\nOtras opciones que encontré:\n${faltan.join('\n')}` : respuesta;
}

/** Áreas de los programas indexados (vienen en rag_valores_filtros). */
async function areasDisponibles() {
  try {
    const { areas = [] } = await obtenerValores();
    return [...new Set(areas.map(areaLegible))].sort((a, b) => a.localeCompare(b, 'es'));
  } catch {
    return []; // el mensaje sirve igual sin la lista
  }
}

/** Respuesta cuando no hay programas: lo dice y orienta hacia lo que sí hay. */
async function mensajeSinResultados() {
  const areas = await areasDisponibles();
  const sugerencia = areas.length
    ? ` Las áreas que sí tenemos son: ${areas.join(', ')}. Pregúntame por alguna de ellas.`
    : '';
  return `${config.generador.sinResultados}${sugerencia}`;
}

/** Qué modelo redacta: Claude si hay clave, si no llama3.2:3b. */
function modeloGenerador() {
  return process.env.ANTHROPIC_API_KEY ? MODELO_CLAUDE : MODELO_OLLAMA;
}

/**
 * Paso 3: redacta la respuesta con el modelo que corresponda.
 * Sin programas recuperados no se llama al modelo: un modelo pequeño
 * tiende a responder igual e inventar, así que se devuelve un texto fijo.
 * @returns {Promise<{respuesta: string, modelo: string}>}
 */
async function redactar(pregunta, programas) {
  if (programas.length === 0) {
    return { respuesta: await mensajeSinResultados(), modelo: SIN_MODELO };
  }
  const modelo = modeloGenerador();
  const respuesta = modelo === MODELO_CLAUDE
    ? await redactarConClaude(pregunta, programas)
    : await redactarConOllama(pregunta, programas);
  if (respuesta === MENSAJE_RECHAZO) return { respuesta, modelo };
  // Si el modelo inventó o citó mal, se usa la lista con los datos reales
  if (!respuestaAnclada(respuesta, programas)) {
    return { respuesta: respuestaDeRespaldo(programas), modelo: `${modelo} → respaldo (respuesta no anclada)` };
  }
  return { respuesta: completarOmitidos(respuesta, programas), modelo };
}

/**
 * RAG completo: extrae filtros SQL, recupera (híbrido) y redacta.
 * Si la pregunta pide algo que no existe en la BD (p. ej. una ciudad sin
 * programas), responde eso directamente en vez de ignorar el filtro.
 * @param {string} pregunta
 * @param {{sinFiltros?: boolean}} opciones
 * @returns {Promise<{respuesta: string, programas: Array, filtros: Object,
 *   noDisponibles: Array, modelo: string}>}
 */
async function preguntar(pregunta, opciones = {}) {
  const {
    filtros, noDisponibles, avisos = [], fueraDeTema = false,
  } = opciones.sinFiltros ? { filtros: {}, noDisponibles: [] } : await analizarPregunta(pregunta);
  if (fueraDeTema) {
    return {
      respuesta: config.generador.fueraDeTema, programas: [], filtros, noDisponibles, modelo: SIN_MODELO,
    };
  }
  if (noDisponibles.length > 0) {
    return {
      respuesta: mensajeNoDisponible(noDisponibles), programas: [], filtros, noDisponibles, modelo: SIN_MODELO,
    };
  }
  const programas = await buscarProgramas(pregunta, { ...opciones, filtros });
  const redactado = await redactar(pregunta, programas);
  // Avisos como "no hay costos guardados" van antes de la respuesta
  const respuesta = [...avisos, redactado.respuesta].join('\n\n');
  return { respuesta, programas, filtros, noDisponibles, modelo: redactado.modelo };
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
  SIN_MODELO,
  respuestaAnclada,
  respuestaDeRespaldo,
  completarOmitidos,
};
