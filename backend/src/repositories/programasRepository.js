// ============================================================
// Repositorio de programas: todas las consultas a la tabla `programas`
// del catálogo público. El controlador arma la respuesta HTTP; acá solo
// vive el acceso a datos, para poder probarlo contra la BD real
// (tests/integracion/programas.bd.test.js).
// ============================================================
const supabase = require('../config/supabase');

const COLUMNAS_LISTADO = `id, nombre, tipo, area_academica, duracion, modalidad, costo_matricula,
       instituciones(nombre, tipo, ciudad, telefono, email, sitio_web)`;

/**
 * Programas activos con área asignada, ordenados por nombre y paginados.
 * Trae la institución con un JOIN (embed de PostgREST por la FK).
 * @returns {Promise<{data, error, count}>}
 */
function listarActivos({ area, search = '', offset = 0, limit = 24 } = {}) {
  let query = supabase
    .from('programas')
    .select(COLUMNAS_LISTADO, { count: 'exact' })
    .eq('activo', true)
    .not('area_academica', 'is', null);

  if (area && area !== 'todos') {
    query = query.eq('area_academica', area);
  }

  if (search.trim()) {
    query = query.ilike('nombre', `%${search.trim()}%`);
  }

  return query
    .order('nombre')
    .range(offset, offset + limit - 1);
}

/**
 * Cuántos programas activos hay en un área, o en total (con área asignada)
 * si no se pasa `area`.
 * @returns {Promise<{count, error}>}
 */
function contarActivos(area) {
  const query = supabase
    .from('programas')
    .select('*', { count: 'exact', head: true })
    .eq('activo', true);

  return area
    ? query.eq('area_academica', area)
    : query.not('area_academica', 'is', null);
}

/**
 * Carreras agrupadas por nombre normalizado: una fila por carrera con
 * cuántas instituciones la ofrecen. Usa la función SQL `listar_carreras`
 * (PostgREST no hace GROUP BY). Cada fila trae `total_carreras`, el total
 * sin paginar, que se devuelve como `count`.
 * @returns {Promise<{data, error, count}>}
 */
async function listarCarreras({ area, search = '', offset = 0, limit = 24 } = {}) {
  const { data, error } = await supabase.rpc('listar_carreras', {
    p_area: area && area !== 'todos' ? area : null,
    p_busqueda: search.trim() || null,
    p_offset: offset,
    p_limite: limit,
  });

  if (error) return { data: null, error, count: 0 };

  const filas = data ?? [];
  const count = filas.length > 0 ? Number(filas[0].total_carreras) : 0;
  const carreras = filas.map(({ total_carreras, ...carrera }) => ({
    ...carrera,
    total_instituciones: Number(carrera.total_instituciones),
    total_programas: Number(carrera.total_programas),
    total_ciudades: Number(carrera.total_ciudades),
  }));

  return { data: carreras, error: null, count };
}

/**
 * Las instituciones que ofrecen una carrera (función SQL `opciones_carrera`),
 * con filtros opcionales por ciudad y modalidad. Cada fila tiene la misma
 * forma que las de `listarActivos`.
 * @returns {Promise<{data, error}>}
 */
function opcionesCarrera(clave, { ciudad, modalidad } = {}) {
  return supabase.rpc('opciones_carrera', {
    p_clave: clave,
    p_ciudad: ciudad?.trim() || null,
    p_modalidad: modalidad?.trim() || null,
  });
}

module.exports = { listarActivos, contarActivos, listarCarreras, opcionesCarrera };
