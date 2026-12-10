'use strict';

const supabase = require('../config/supabase');
const { calcularHashContenido } = require('../utils/calcularHashContenido');
const reintentar = require('../utils/reintentar');
const { MODELO, generarEmbeddings, aVectorPg, textoPrograma } = require('./embeddings');

const TAMANO_PAGINA = 1000;
const TAMANO_LOTE = 32;
const COLUMNAS_PROGRAMA = 'id, nombre, tipo, area_academica, duracion, modalidad, descripcion, requisitos, activo, instituciones(nombre, ciudad)';
const COLUMNAS_EXISTENTES = 'programa_id, hash_contenido, modelo';

async function traerTodo(tabla, columnas, filtro = (query) => query) {
  const filas = [];
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await filtro(supabase.from(tabla).select(columnas))
      .order(tabla === 'programas' ? 'id' : 'programa_id')
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error(`Leyendo ${tabla}: ${error.message}`);

    filas.push(...(data ?? []));
    if ((data ?? []).length < TAMANO_PAGINA) return filas;
  }
}

async function indexarPendientes(programas, existentes, recalcularTodo = false) {
  const indexados = new Map(existentes.map((fila) => [fila.programa_id, fila]));
  const pendientes = programas
    .map((programa) => {
      const contenido = textoPrograma(programa);
      return {
        id: programa.id,
        contenido,
        hashContenido: calcularHashContenido(contenido),
      };
    })
    .filter(({ id, hashContenido }) => {
      const previo = indexados.get(id);
      return recalcularTodo
        || !previo
        || previo.hash_contenido !== hashContenido
        || previo.modelo !== MODELO;
    });

  console.log(`Programas activos: ${programas.length} · ya al día: ${programas.length - pendientes.length} · por indexar: ${pendientes.length}`);
  if (pendientes.length > 0) console.log(`Cargando modelo ${MODELO} (la primera vez se descarga)...`);

  for (let i = 0; i < pendientes.length; i += TAMANO_LOTE) {
    const lote = pendientes.slice(i, i + TAMANO_LOTE);
    const vectores = await reintentar(
      () => generarEmbeddings(lote.map((programa) => programa.contenido)),
    );
    if (!Array.isArray(vectores) || vectores.length !== lote.length) {
      throw new Error(`Ollama devolvió ${vectores?.length ?? 0} vectores para un lote de ${lote.length} programas`);
    }

    const filas = lote.map((programa, j) => ({
      programa_id: programa.id,
      contenido: programa.contenido,
      embedding: aVectorPg(vectores[j]),
      modelo: MODELO,
      updated_at: new Date().toISOString(),
      hash_contenido: programa.hashContenido,
    }));

    await reintentar(async () => {
      const { error } = await supabase.from('programas_embeddings').upsert(filas);
      if (error) throw new Error(`Guardando embeddings: ${error.message}`);
    });
    console.log(`  ${Math.min(i + TAMANO_LOTE, pendientes.length)}/${pendientes.length}`);
  }

  return {
    programasActivos: programas.length,
    yaAlDia: programas.length - pendientes.length,
    porIndexar: pendientes.length,
  };
}

async function indexarPrograma(programaId) {
  if (!programaId) throw new Error('Se requiere el ID del programa para indexarlo');

  const { data: programa, error } = await supabase
    .from('programas')
    .select(COLUMNAS_PROGRAMA)
    .eq('id', programaId)
    .maybeSingle();
  if (error) throw new Error(`Leyendo programa ${programaId}: ${error.message}`);

  if (!programa || !programa.activo) {
    await reintentar(async () => {
      const { error: deleteError } = await supabase
        .from('programas_embeddings')
        .delete()
        .eq('programa_id', programaId);
      if (deleteError) throw new Error(`Eliminando embedding del programa ${programaId}: ${deleteError.message}`);
    });
    return { programasActivos: 0, yaAlDia: 0, porIndexar: 0 };
  }

  const existentes = await traerTodo(
    'programas_embeddings',
    COLUMNAS_EXISTENTES,
    (query) => query.eq('programa_id', programaId),
  );
  return indexarPendientes([programa], existentes);
}

async function indexarTodosProgramas({ recalcularTodo = false } = {}) {
  const inicio = Date.now();
  const programas = await traerTodo(
    'programas',
    COLUMNAS_PROGRAMA,
    (query) => query.eq('activo', true),
  );
  const existentes = await traerTodo('programas_embeddings', COLUMNAS_EXISTENTES);
  const resultado = await indexarPendientes(programas, existentes, recalcularTodo);

  console.log(`Listo en ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
  return resultado;
}

module.exports = { indexarPrograma, indexarTodosProgramas };
