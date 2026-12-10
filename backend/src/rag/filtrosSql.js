// ============================================================
// RAG · Filtros SQL
// Convierte la pregunta del estudiante en filtros SQL estructurados:
//   "algo virtual y gratis en Medellín"
//     -> { modalidad: 'Virtual', ciudad: 'Medellín', costo_maximo: 0 }
//
// llama3.2:3b devuelve JSON con un esquema cuyas opciones son los
// valores reales de la BD. Después se valida otra vez contra la lista
// blanca de config.js: lo que no esté en la lista se ignora.
// ============================================================
const supabase = require('../config/supabase');
const config = require('./config');
const { llamarOllama } = require('./embeddings');

const CLAVES = Object.keys(config.filtrosSql);

let valoresEnCache = null;

/** Valores reales de modalidad, tipo y ciudad (se piden una vez). */
async function obtenerValores() {
  if (!valoresEnCache) {
    const { data, error } = await supabase.rpc(config.valoresFiltros.funcion);
    if (error) throw new Error(`${config.valoresFiltros.funcion} falló: ${error.message}`);
    valoresEnCache = data;
  }
  return valoresEnCache;
}

function limpiarCache() {
  valoresEnCache = null;
}

/** Esquema JSON que obliga al modelo a elegir solo valores válidos o null. */
function esquemaFiltros(valores) {
  const properties = {};
  for (const clave of CLAVES) {
    properties[clave] = clave === 'costo_maximo'
      ? { type: ['integer', 'null'] }
      : { enum: [...(valores[clave] ?? []), null] };
  }
  return { type: 'object', properties, required: CLAVES };
}

function instruccionesExtractor(valores) {
  const listas = CLAVES.filter((c) => c !== 'costo_maximo')
    .map((c) => `- ${c}: ${(valores[c] ?? []).join(', ')}`)
    .join('\n');
  return `Extraes filtros de búsqueda de la pregunta de un estudiante sobre programas académicos.
Valores posibles:
${listas}
- costo_maximo: número entero en pesos colombianos
Reglas:
- Usa un filtro SOLO si la pregunta lo pide explícitamente. Si no lo menciona, usa null.
- "en línea", "online" o "desde mi casa" significan la modalidad Virtual.
- "gratis" o "sin pagar" significan costo_maximo 0. "2 millones" es 2000000.
- No adivines la ciudad ni el tipo a partir del tema de la pregunta.
Responde solo con el JSON.`;
}

function normalizar(s) {
  return String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/**
 * Reglas fijas: si la pregunta nombra literalmente un valor de la BD
 * (también en plural: "técnicos", "virtuales"), se usa como filtro.
 * El modelo pequeño a veces se salta estas palabras directas.
 */
function filtrosPorPalabras(pregunta, valores) {
  const palabras = new Set(normalizar(pregunta).split(/[^a-z0-9ñ]+/).filter(Boolean));
  const filtros = {};
  for (const clave of CLAVES) {
    if (clave === 'costo_maximo') continue;
    const encontrado = (valores[clave] ?? []).find((v) => {
      const base = normalizar(v);
      if (base.includes(' ')) return normalizar(pregunta).includes(base);
      return [base, `${base}s`, `${base}es`].some((forma) => palabras.has(forma));
    });
    if (encontrado) filtros[clave] = encontrado;
  }
  return filtros;
}

/**
 * Valida la salida del modelo contra la lista blanca. Compara sin
 * mayúsculas ni tildes, y devuelve el valor tal como está en la BD.
 */
function validarFiltros(crudo, valores) {
  const filtros = {};
  for (const clave of CLAVES) {
    const valor = crudo?.[clave];
    if (valor === null || valor === undefined || valor === '') continue;
    if (clave === 'costo_maximo') {
      const numero = Number(valor);
      if (Number.isInteger(numero) && numero >= 0) filtros.costo_maximo = numero;
      continue;
    }
    const encontrado = (valores[clave] ?? []).find((v) => normalizar(v) === normalizar(valor));
    if (encontrado) filtros[clave] = encontrado;
  }
  return filtros;
}

/**
 * Pregunta -> filtros SQL válidos.
 * @returns {Promise<Object>} p. ej. { modalidad: 'Virtual', costo_maximo: 0 }
 */
async function extraerFiltros(pregunta) {
  const valores = await obtenerValores();
  const data = await llamarOllama('/api/chat', {
    model: config.extractor.modelo,
    stream: false,
    format: esquemaFiltros(valores),
    options: { temperature: config.extractor.temperatura },
    messages: [
      { role: 'system', content: instruccionesExtractor(valores) },
      { role: 'user', content: pregunta },
    ],
  });

  let delModelo = {};
  try {
    delModelo = validarFiltros(JSON.parse(data.message.content), valores);
  } catch {
    // si el modelo no devolvió JSON válido, quedan solo las reglas fijas
  }
  // Las palabras literales de la pregunta mandan sobre lo que dedujo el modelo
  return { ...delModelo, ...filtrosPorPalabras(pregunta, valores) };
}

/** Filtros -> parámetros de la función SQL match_programas. */
function aParametrosSql(filtros) {
  const parametros = {};
  for (const [clave, valor] of Object.entries(filtros)) {
    parametros[config.filtrosSql[clave].parametro] = valor;
  }
  return parametros;
}

/** Filtros -> texto legible de la parte WHERE (para mostrar y documentar). */
function describirFiltros(filtros) {
  const condiciones = Object.entries(filtros).map(([clave, valor]) => {
    const { columna, operador } = config.filtrosSql[clave];
    const literal = typeof valor === 'number' ? valor : `'${valor}'`;
    return `${columna} ${operador} ${literal}`;
  });
  return condiciones.length ? condiciones.join(' AND ') : '(sin filtros: solo embeddings)';
}

module.exports = {
  extraerFiltros,
  validarFiltros,
  filtrosPorPalabras,
  esquemaFiltros,
  aParametrosSql,
  describirFiltros,
  obtenerValores,
  limpiarCache,
};
