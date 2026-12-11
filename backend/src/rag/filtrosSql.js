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
// Filtros en los que el modelo escribe el valor tal cual (aunque no exista en
// la BD) para poder avisar "no hay programas en Cali" en vez de ignorarlo.
const LIBRES = CLAVES.filter((c) => config.filtrosSql[c].avisarSiNoExiste);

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

/**
 * Esquema JSON para el modelo: valores de la BD o null. Los filtros con
 * `avisarSiNoExiste` son texto libre; se validan después contra la BD.
 */
function esquemaFiltros(valores) {
  const properties = {};
  for (const clave of CLAVES) {
    if (clave === 'costo_maximo') properties[clave] = { type: ['integer', 'null'] };
    else if (LIBRES.includes(clave)) properties[clave] = { type: ['string', 'null'] };
    else properties[clave] = { enum: [...(valores[clave] ?? []), null] };
  }
  // ¿La pregunta es para elegir qué estudiar? Con miles de programas la
  // búsqueda siempre encuentra algo parecido ("una película" -> Cine), así
  // que las preguntas fuera de tema se detectan aquí, no con el umbral.
  properties.sobre_estudios = { type: 'boolean' };
  return { type: 'object', properties, required: [...CLAVES, 'sobre_estudios'] };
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
${LIBRES.map((c) => `- Si la pregunta nombra una ${c} que no está en la lista, escríbela igual, tal como aparece.`).join('\n')}
- Usa un filtro SOLO si la pregunta lo pide explícitamente. Si no lo menciona, usa null.
- "en línea", "online" o "desde mi casa" significan la modalidad Virtual.
- "gratis" o "sin pagar" significan costo_maximo 0. "2 millones" es 2000000.
- No adivines la ciudad ni el tipo a partir del tema de la pregunta.
- sobre_estudios: true si la pregunta busca qué estudiar, una carrera, una profesión,
  un programa o una institución, nombra un área o tema que se puede estudiar, o cuenta
  gustos o intereses. Ejemplos true: "diseño gráfico", "zootecnia", "me gusta la música",
  "cuidar el medio ambiente", "trabajar en el campo", "programas técnicos en Bogotá".
  false SOLO si claramente es otra cosa. Ejemplos false: "qué hora es", "hola, cómo estás",
  "recomiéndame una película", "cuánto es 2 más 2", "me duele la cabeza", "cuéntame un chiste".
  Si dudas, usa true.
Responde solo con el JSON.`;
}

function normalizar(s) {
  return String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Texto sin tildes ni signos, solo palabras separadas por un espacio. */
function soloPalabras(t) {
  return normalizar(t).replace(/[^a-z0-9ñ]+/g, ' ').trim();
}

/**
 * Forma "como la escribe la gente" de un valor de la BD: sin tildes ni
 * signos y sin los sufijos oficiales ("Bogotá D.C." -> "bogota").
 */
function formaComun(clave, valor) {
  let forma = soloPalabras(valor);
  for (const sufijo of config.filtrosSql[clave]?.sufijosIgnorados ?? []) {
    if (forma.endsWith(` ${sufijo}`)) forma = forma.slice(0, -(sufijo.length + 1));
  }
  return forma;
}

/** ¿Son el mismo valor? ("bogota" = "Bogotá D.C.", "medellin" = "Medellín") */
function mismoValor(clave, a, b) {
  return formaComun(clave, a) === formaComun(clave, b);
}

/** Sinónimos configurados para un valor (config.js). */
function sinonimosDe(clave, valor) {
  return Object.entries(config.filtrosSql[clave]?.sinonimos ?? {})
    .find(([v]) => normalizar(v) === normalizar(valor))?.[1] ?? [];
}

/**
 * Reglas fijas: si la pregunta nombra un valor de la BD o uno de sus
 * sinónimos (también en plural: "técnicos", "virtuales"), se usa como
 * filtro. El modelo pequeño a veces se salta estas palabras directas.
 */
function filtrosPorPalabras(pregunta, valores) {
  const filtros = {};
  for (const clave of CLAVES) {
    if (clave === 'costo_maximo') continue;
    const encontrado = (valores[clave] ?? []).find((v) => [formaComun(clave, v), ...sinonimosDe(clave, v)]
      .some((forma) => apareceEnPregunta(forma, pregunta)));
    if (encontrado) filtros[clave] = encontrado;
  }
  return filtros;
}

/** ¿La frase está escrita en la pregunta? (palabras completas, sin tildes, admite plural) */
function apareceEnPregunta(frase, pregunta) {
  const buscado = soloPalabras(frase);
  if (!buscado) return false;
  const texto = ` ${soloPalabras(pregunta)} `;
  return ['', 's', 'es'].some((plural) => texto.includes(` ${buscado}${plural} `));
}

/**
 * ¿La pregunta respalda este filtro? El modelo pequeño a veces agrega
 * filtros que nadie pidió ("trabajar en el campo" -> Virtual, "cuidar
 * enfermos" -> Bogotá). Solo se aceptan si la pregunta nombra el valor,
 * uno de sus sinónimos o, para el costo, habla de dinero.
 */
function respaldadoPorPregunta(clave, valor, pregunta) {
  const def = config.filtrosSql[clave];
  if (clave === 'costo_maximo') {
    return /\d/.test(pregunta) || (def.palabras ?? []).some((p) => apareceEnPregunta(p, pregunta));
  }
  return [formaComun(clave, valor), ...sinonimosDe(clave, valor)]
    .some((forma) => apareceEnPregunta(forma, pregunta));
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
    const encontrado = (valores[clave] ?? []).find((v) => mismoValor(clave, v, valor));
    if (encontrado) filtros[clave] = encontrado;
  }
  return filtros;
}

/**
 * Valores que la pregunta pide pero que NO existen en la BD (p. ej. "Cali").
 * Solo cuenta si el valor aparece literalmente en la pregunta: así una
 * ciudad que el modelo se inventó no bloquea la búsqueda.
 * @returns {Array<{filtro: string, pedido: string, disponibles: string[]}>}
 */
function filtrosNoDisponibles(crudo, valores, pregunta) {
  const faltan = [];
  for (const clave of LIBRES) {
    const valor = crudo?.[clave];
    if (typeof valor !== 'string' || !valor.trim()) continue;
    const lista = valores[clave] ?? [];
    if (lista.some((v) => mismoValor(clave, v, valor))) continue;
    if (apareceEnPregunta(valor, pregunta)) {
      faltan.push({ filtro: clave, pedido: valor.trim(), disponibles: lista });
    }
  }
  return faltan;
}


/**
 * Pregunta -> filtros SQL válidos + lo que se pidió y no existe en la BD.
 * `avisos`: cosas que no se pueden filtrar pero no impiden buscar
 * (p. ej. pidió "gratis" y la BD no tiene costos guardados).
 * `fueraDeTema`: la pregunta no es para elegir qué estudiar.
 * @returns {Promise<{filtros: Object, noDisponibles: Array, avisos: string[], fueraDeTema: boolean}>}
 */
async function analizarPregunta(pregunta) {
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

  let crudo = {};
  try {
    crudo = JSON.parse(data.message.content);
  } catch {
    // si el modelo no devolvió JSON válido, quedan solo las reglas fijas
  }
  // Las palabras literales de la pregunta mandan sobre lo que dedujo el modelo
  const delModelo = validarFiltros(crudo, valores);
  for (const [clave, valor] of Object.entries(delModelo)) {
    if (!respaldadoPorPregunta(clave, valor, pregunta)) delete delModelo[clave];
  }
  const filtros = { ...delModelo, ...filtrosPorPalabras(pregunta, valores) };
  const noDisponibles = filtrosNoDisponibles(crudo, valores, pregunta)
    .filter((f) => !(f.filtro in filtros));

  // Los programas del SNIES no traen costo: filtrar por precio dejaría la
  // lista vacía. Se quita el filtro y se le avisa al estudiante.
  const avisos = [];
  if ('costo_maximo' in filtros && valores.hay_costos === false) {
    delete filtros.costo_maximo;
    avisos.push('Todavía no tenemos los costos de matrícula guardados, así que no puedo filtrar por precio.');
  }
  // Si el modelo no respondió JSON se asume que sí es sobre estudios. Las
  // reglas fijas mandan: con un filtro o una palabra de estudio, es del tema.
  const fueraDeTema = crudo.sobre_estudios === false
    && Object.keys(filtros).length === 0
    && noDisponibles.length === 0
    && !config.extractor.palabrasDeEstudio.some((p) => apareceEnPregunta(p, pregunta));
  return { filtros, noDisponibles, avisos, fueraDeTema };
}

/**
 * Pregunta -> filtros SQL válidos.
 * @returns {Promise<Object>} p. ej. { modalidad: 'Virtual', costo_maximo: 0 }
 */
async function extraerFiltros(pregunta) {
  return (await analizarPregunta(pregunta)).filtros;
}

/** Respuesta fija cuando la pregunta pide algo que no existe en la BD. */
function mensajeNoDisponible(noDisponibles) {
  const MAX = 8; // con datos reales hay ~60 ciudades: se muestran algunas
  return noDisponibles.map(({ filtro, pedido, disponibles }) => {
    const resto = disponibles.length - MAX;
    const lista = disponibles.slice(0, MAX).join(', ') + (resto > 0 ? ` y ${resto} más` : '');
    const opciones = disponibles.length ? ` Por ahora hay en: ${lista}.` : '';
    return `No hay programas con ${filtro} "${pedido}" en Brota.${opciones}`;
  }).join(' ');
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
  analizarPregunta,
  extraerFiltros,
  filtrosNoDisponibles,
  mensajeNoDisponible,
  respaldadoPorPregunta,
  validarFiltros,
  filtrosPorPalabras,
  esquemaFiltros,
  aParametrosSql,
  describirFiltros,
  obtenerValores,
  limpiarCache,
};
