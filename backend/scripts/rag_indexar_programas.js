'use strict';
// ============================================================
// RAG · Indexar programas
// Genera el embedding de cada programa activo y lo guarda en
// public.programas_embeddings. Solo recalcula los programas cuyo
// texto cambió desde la última vez (se puede correr las veces que sea).
//
// Uso (desde backend/):   pnpm rag:indexar
//   --todo   vuelve a calcular todos, aunque no hayan cambiado
// ============================================================
require('dotenv').config();
const supabase = require('../src/config/supabase');
const config = require('../src/rag/config');
const { MODELO, generarEmbeddings, aVectorPg, textoPrograma } = require('../src/rag/embeddings');

const TAMANO_PAGINA = 1000; // filas por consulta (límite de PostgREST)
const TAMANO_LOTE = 32; // textos por llamada al modelo

async function traerTodo(tabla, columnas, filtro = (q) => q) {
  const filas = [];
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await filtro(supabase.from(tabla).select(columnas))
      .order(tabla === 'programas' ? 'id' : 'programa_id')
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error(`Leyendo ${tabla}: ${error.message}`);
    filas.push(...data);
    if (data.length < TAMANO_PAGINA) return filas;
  }
}

/**
 * Guarda un lote con reintentos: con miles de programas, Supabase local a
 * veces corta la conexión un momento ("Database connection error").
 */
async function guardarLote(filas, intentos = 4) {
  for (let intento = 1; ; intento += 1) {
    const { error, status } = await supabase.from('programas_embeddings').upsert(filas);
    if (!error) return;
    const detalle = error.message || `HTTP ${status || 'sin respuesta'}`;
    if (intento >= intentos) throw new Error(`Guardando embeddings: ${detalle}`);
    console.log(`  (reintento ${intento}/${intentos - 1}: ${detalle})`);
    await new Promise((r) => setTimeout(r, 2000 * intento));
  }
}

async function main() {
  const recalcularTodo = process.argv.includes('--todo');
  const t0 = Date.now();

  const { excluirTipos } = config.indexar;
  const programas = (await traerTodo(
    'programas',
    'id, nombre, tipo, area_academica, duracion, modalidad, descripcion, requisitos, instituciones(nombre, ciudad)',
    (q) => q.eq('activo', true),
  )).filter((p) => !excluirTipos.includes(p.tipo)); // p. ej. sin posgrados
  const existentes = await traerTodo('programas_embeddings', 'programa_id, contenido, modelo');
  const indexados = new Map(existentes.map((e) => [e.programa_id, e]));

  const pendientes = programas
    .map((p) => ({ id: p.id, contenido: textoPrograma(p) }))
    .filter(({ id, contenido }) => {
      const previo = indexados.get(id);
      return recalcularTodo || !previo || previo.contenido !== contenido || previo.modelo !== MODELO;
    });

  // Quitar embeddings de programas que ya no se indexan (posgrados, inactivos)
  const vigentes = new Set(programas.map((p) => p.id));
  const sobrantes = existentes.map((e) => e.programa_id).filter((id) => !vigentes.has(id));
  for (let i = 0; i < sobrantes.length; i += 200) {
    const { error } = await supabase.from('programas_embeddings').delete().in('programa_id', sobrantes.slice(i, i + 200));
    if (error) throw new Error(`Borrando embeddings sobrantes: ${error.message}`);
  }
  if (sobrantes.length) console.log(`Embeddings quitados (programas que ya no se indexan): ${sobrantes.length}`);

  console.log(`Programas a indexar (sin ${excluirTipos.join(', ')}): ${programas.length} · ya al día: ${programas.length - pendientes.length} · por indexar: ${pendientes.length}`);
  if (pendientes.length > 0) console.log(`Cargando modelo ${MODELO} (la primera vez se descarga)...`);

  for (let i = 0; i < pendientes.length; i += TAMANO_LOTE) {
    const lote = pendientes.slice(i, i + TAMANO_LOTE);
    const vectores = await generarEmbeddings(lote.map((p) => p.contenido));
    const filas = lote.map((p, j) => ({
      programa_id: p.id,
      contenido: p.contenido,
      embedding: aVectorPg(vectores[j]),
      modelo: MODELO,
      updated_at: new Date().toISOString(),
    }));
    await guardarLote(filas);
    console.log(`  ${Math.min(i + TAMANO_LOTE, pendientes.length)}/${pendientes.length}`);
  }

  console.log(`Listo en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
