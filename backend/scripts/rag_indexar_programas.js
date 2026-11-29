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

async function main() {
  const recalcularTodo = process.argv.includes('--todo');
  const t0 = Date.now();

  const programas = await traerTodo(
    'programas',
    'id, nombre, tipo, area_academica, duracion, modalidad, descripcion, requisitos, instituciones(nombre, ciudad)',
    (q) => q.eq('activo', true),
  );
  const existentes = await traerTodo('programas_embeddings', 'programa_id, contenido, modelo');
  const indexados = new Map(existentes.map((e) => [e.programa_id, e]));

  const pendientes = programas
    .map((p) => ({ id: p.id, contenido: textoPrograma(p) }))
    .filter(({ id, contenido }) => {
      const previo = indexados.get(id);
      return recalcularTodo || !previo || previo.contenido !== contenido || previo.modelo !== MODELO;
    });

  console.log(`Programas activos: ${programas.length} · ya al día: ${programas.length - pendientes.length} · por indexar: ${pendientes.length}`);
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
    const { error } = await supabase.from('programas_embeddings').upsert(filas);
    if (error) throw new Error(`Guardando embeddings: ${error.message}`);
    console.log(`  ${Math.min(i + TAMANO_LOTE, pendientes.length)}/${pendientes.length}`);
  }

  console.log(`Listo en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
