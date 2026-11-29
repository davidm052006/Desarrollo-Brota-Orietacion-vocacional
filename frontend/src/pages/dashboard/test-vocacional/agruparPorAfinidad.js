import { normalizarCategoria } from '../../../utils/areaColors';

// Observaciones de la evaluación (25 nov), sugerencia 3: mostrar cada afinidad
// por separado con sus opciones. El backend ya reparte las recomendaciones
// entre las 3 categorías más altas (CAP_POR_RANGO 4-3-1 en
// algoritmoRecomendacion.js) y cada una trae su `area`, así que se agrupan
// aquí sin cambiar el contrato de /api/perfil/recomendaciones.
//
// Devuelve { grupos: [{ ...score, rango, programas }], otras } o null si los
// scores no traen `clave` (entonces TestResult usa la cuadrícula de siempre).
export function agruparPorAfinidad(recomendaciones, scores, maxAfinidades = 3) {
  const top = scores.filter(s => s.clave).slice(0, maxAfinidades);
  if (top.length === 0) return null;
  const grupos = top.map((s, rango) => ({ ...s, rango, programas: [] }));
  const otras = [];
  for (const rec of recomendaciones) {
    const grupo = grupos.find(g => g.clave === normalizarCategoria(rec.area));
    (grupo ? grupo.programas : otras).push(rec);
  }
  return { grupos, otras };
}
