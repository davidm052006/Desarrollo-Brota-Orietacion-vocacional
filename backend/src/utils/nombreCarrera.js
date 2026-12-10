// ============================================================
// Clave de una carrera: el nombre sin tildes, en minúsculas y sin
// espacios de más. Dos programas con la misma clave son la misma
// carrera ofrecida por instituciones distintas.
//
// Debe dar lo mismo que la función SQL public.normalizar_nombre_carrera
// (supabase/migrations/20261202000000_carreras_agrupadas.sql).
// ============================================================

/**
 * "  Ingeniería  de SISTEMAS " → "ingenieria de sistemas"
 * @param {string|null|undefined} nombre
 * @returns {string}
 */
function normalizarNombreCarrera(nombre) {
  return String(nombre ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

module.exports = { normalizarNombreCarrera };
