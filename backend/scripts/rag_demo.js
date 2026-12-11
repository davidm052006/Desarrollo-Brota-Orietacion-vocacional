'use strict';
// ============================================================
// RAG · Demo explicada (para presentar y para estudiar)
//
// Hace lo mismo que `pnpm rag:preguntar`, pero se detiene en cada paso
// y muestra QUÉ entra y QUÉ sale: el vector de la pregunta, los filtros
// que sacó la IA, la llamada SQL, los programas recuperados (con y sin
// filtros, para ver por qué es híbrido), el prompt y la respuesta.
//
// Uso (desde backend/):
//   pnpm rag:demo                          (usa una pregunta de ejemplo)
//   pnpm rag:demo "quiero estudiar desde mi casa algo de números"
//   pnpm rag:demo "..." --sin-pausas       (no espera Enter entre pasos)
//
// Necesita: Supabase local con las migraciones, `pnpm rag:indexar`
// ya corrido y Ollama abierto con bge-m3 y llama3.2:3b.
// ============================================================
require('dotenv').config();
const readline = require('node:readline/promises');
const supabase = require('../src/config/supabase');
const config = require('../src/rag/config');
const { generarEmbeddings } = require('../src/rag/embeddings');
const {
  analizarPregunta, obtenerValores, aParametrosSql, describirFiltros, mensajeNoDisponible,
} = require('../src/rag/filtrosSql');
const {
  buscarProgramas, mensajeUsuario, redactar, INSTRUCCIONES,
} = require('../src/rag/ragProgramas');

const PREGUNTA_EJEMPLO = 'programas técnicos gratis en Medellín para trabajar en el campo';

const args = process.argv.slice(2);
const conPausas = !args.includes('--sin-pausas') && process.stdin.isTTY;
const pregunta = args.filter((a) => !a.startsWith('--')).join(' ').trim() || PREGUNTA_EJEMPLO;

const tiempos = [];

function titulo(numero, texto) {
  console.log(`\n${'='.repeat(64)}\n PASO ${numero} · ${texto}\n${'='.repeat(64)}`);
}

function nota(texto) {
  console.log(`  ▸ ${texto}`);
}

async function pausa() {
  if (!conPausas) return;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question('\n  [Enter para seguir]');
  rl.close();
}

/** Ejecuta una función y guarda cuánto tardó. */
async function medir(nombre, fn) {
  const t0 = Date.now();
  const resultado = await fn();
  tiempos.push([nombre, (Date.now() - t0) / 1000]);
  return resultado;
}

function barra(similitud) {
  const llenos = Math.round(similitud * 20);
  return `${'█'.repeat(llenos)}${'░'.repeat(20 - llenos)}`;
}

function imprimirProgramas(programas) {
  if (programas.length === 0) {
    console.log('    (ninguno cumple los filtros y el umbral)');
    return;
  }
  programas.forEach((p, i) => {
    const donde = [p.institucion, p.ciudad].filter(Boolean).join(', ');
    const costo = p.costo_matricula != null ? `$${p.costo_matricula.toLocaleString('es-CO')}` : 's/d';
    console.log(`    [${i + 1}] ${barra(p.similitud)} ${p.similitud.toFixed(2)} (contraste +${p.contraste.toFixed(2)})  ${p.nombre}`);
    console.log(`        ${donde} · ${p.modalidad ?? ''} · ${p.tipo ?? ''} · ${costo}`);
  });
}

async function main() {
  console.log('\nRAG híbrido sobre la tabla `programas` de Brota');
  console.log(`Pregunta del estudiante: "${pregunta}"`);

  // ---- PASO 0: qué hay en la base de datos -----------------------------
  titulo(0, 'Lo que ya está indexado (se hizo antes con pnpm rag:indexar)');
  const local = /127\.0\.0\.1|localhost/.test(process.env.SUPABASE_URL ?? '');
  nota(`Base de datos: ${local ? 'Supabase LOCAL (Docker)' : 'Supabase en la NUBE (¡ojo: es la del equipo!)'}`);
  const { count, error, status } = await supabase
    .from('programas_embeddings')
    .select('programa_id', { count: 'exact', head: true });
  if (error) {
    const detalle = error.message || `HTTP ${status || 'sin respuesta'}`;
    throw new Error(`Leyendo programas_embeddings: ${detalle}.\n`
      + '  Si acabas de encender Supabase, espera unos segundos y vuelve a intentar.\n'
      + '  Si sigue, revisa que Docker esté abierto y que SUPABASE_URL apunte a la base local.');
  }
  nota(`programas_embeddings tiene ${count} programas, cada uno con un vector de ${config.embeddings.dimensiones} números.`);
  if (!count) throw new Error('No hay programas indexados. Corre primero: pnpm rag:indexar');
  nota('Ese vector se calculó a partir del texto del programa (nombre, tipo, área, modalidad, ciudad, descripción...).');
  await pausa();

  // ---- PASO 1a: pregunta -> vector -----------------------------------------
  titulo('1a', `Pregunta → vector (embedding con ${config.embeddings.modelo})`);
  const [vector] = await medir('1a. Embedding (bge-m3)', () => generarEmbeddings([pregunta]));
  const primeros = vector.slice(0, 6).map((n) => n.toFixed(4)).join(', ');
  nota(`La pregunta ahora es una lista de ${vector.length} números: [${primeros}, ...]`);
  nota('Ningún número significa algo por sí solo: lo que importa es la DIRECCIÓN del vector.');
  nota('Textos con significado parecido quedan apuntando hacia el mismo lado.');
  await pausa();

  // ---- PASO 1b: pregunta -> filtros SQL ------------------------------------
  titulo('1b', `Pregunta → filtros SQL (${config.extractor.modelo} devuelve JSON)`);
  const valores = await obtenerValores();
  nota('Valores que existen en la BD (la IA solo puede elegir entre estos):');
  for (const [clave, lista] of Object.entries(valores)) {
    if (Array.isArray(lista)) console.log(`      ${clave}: ${lista.join(', ')}`);
  }
  const { filtros, noDisponibles } = await medir('1b. Filtros (llama3.2:3b)', () => analizarPregunta(pregunta));
  nota(`JSON validado: ${JSON.stringify(filtros)}`);
  nota(`Parte WHERE:   ${describirFiltros(filtros)}`);
  nota('La IA NO escribe SQL: solo elige valores, y se pasan como parámetros.');
  if (noDisponibles.length > 0) {
    nota('La pregunta pide algo que NO existe en la BD:');
    noDisponibles.forEach((f) => console.log(`      ${f.filtro} = "${f.pedido}" (no está en la lista)`));
    nota('En vez de quitar el filtro y recomendar otra cosa, se responde eso y se para aquí.');
    console.log(`\n  Respuesta (fija, sin modelo):\n\n    ${mensajeNoDisponible(noDisponibles)}\n`);
    return;
  }
  await pausa();

  // ---- PASO 2: recuperar (búsqueda híbrida) --------------------------------
  titulo(2, 'RECUPERAR: búsqueda híbrida en PostgreSQL (pgvector)');
  const parametros = {
    query_embedding: `[${vector.length} números]`,
    match_count: config.busqueda.cantidad,
    umbral: config.busqueda.umbral,
    contraste_minimo: config.busqueda.contrasteMinimo,
    ...aParametrosSql(filtros),
  };
  nota(`supabase.rpc('${config.busqueda.funcion}', ${JSON.stringify(parametros)})`);
  nota('Dentro de la función: WHERE con los filtros  +  ORDER BY distancia coseno (<=>)  +  LIMIT top-k');
  nota('contraste = similitud del programa − mediana de TODOS los programas con esta pregunta.');
  nota('Una pregunta sin relación se parece "un poco" a todos: ninguno se despega y no pasa nada.');
  const programas = await medir('2. Búsqueda híbrida (SQL)', () => buscarProgramas(pregunta, { filtros, vector }));
  console.log('\n  Con filtros (HÍBRIDO) — esto es lo que lee el modelo:');
  imprimirProgramas(programas);
  nota(`Solo pasan los que tienen similitud ≥ ${config.busqueda.umbral} Y contraste ≥ ${config.busqueda.contrasteMinimo} (config.js).`);

  if (Object.keys(filtros).length > 0) {
    const soloEmbeddings = await buscarProgramas(pregunta, { vector });
    console.log('\n  Para comparar, SOLO embeddings (sin WHERE):');
    imprimirProgramas(soloEmbeddings);
    nota('Sin filtros pueden colarse programas de otra ciudad, modalidad o costo.');
  }
  await pausa();

  // ---- PASO 3: generar -------------------------------------------------------
  titulo(3, 'GENERAR: el modelo redacta usando SOLO esos programas');
  nota('Instrucciones fijas (system prompt), resumidas:');
  INSTRUCCIONES.split('\n').filter((l) => l.startsWith('-')).forEach((l) => console.log(`      ${l}`));
  nota('Mensaje que recibe el modelo (contexto recuperado + pregunta):');
  // Se muestra completo solo el primer programa; los demás van con el mismo formato
  let vista = mensajeUsuario(pregunta, programas.slice(0, 1));
  if (programas.length > 1) {
    vista = vista.replace('</programas>', `(... ${programas.length - 1} programa(s) más con el mismo formato ...)\n</programas>`);
  }
  console.log(vista.split('\n').map((l) => `      ${l}`).join('\n'));
  await pausa();

  const { respuesta, modelo } = await medir('3. Redactar', () => redactar(pregunta, programas));
  console.log(`\n  Respuesta (${modelo}):\n`);
  console.log(respuesta.split('\n').map((l) => `    ${l}`).join('\n'));
  if (programas.length === 0) nota('No había programas: se respondió un texto fijo para que el modelo no invente.');
  else nota('Los [1], [2], [3] señalan de qué programa recuperado sale cada dato.');

  // ---- Resumen -----------------------------------------------------------------
  titulo('✓', 'Resumen de tiempos');
  for (const [nombre, segundos] of tiempos) {
    console.log(`    ${nombre.padEnd(30)} ${segundos.toFixed(1).padStart(5)} s`);
  }
  const total = tiempos.reduce((suma, [, s]) => suma + s, 0);
  console.log(`    ${'Total'.padEnd(30)} ${total.toFixed(1).padStart(5)} s\n`);
}

main().catch((err) => {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
});
