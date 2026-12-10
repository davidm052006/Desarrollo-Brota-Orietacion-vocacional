// Clave de una carrera: el nombre sin tildes, en minúsculas y sin espacios
// de más. Es la misma regla que backend/src/utils/nombreCarrera.js y que la
// función SQL normalizar_nombre_carrera, así la clave que devuelve
// /api/programas/carreras sirve para pedir sus opciones.
export function normalizarNombreCarrera(nombre) {
  return String(nombre ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

// Deja la primera recomendación de cada carrera. Las recomendaciones llegan
// ordenadas por compatibilidad, así que se queda la más alta. Sirve para los
// resultados guardados antes de que el algoritmo quitara repetidas. Una
// recomendación sin nombre se deja: no hay cómo saber si está repetida.
export function quitarCarrerasRepetidas(recomendaciones) {
  const vistas = new Set();
  return recomendaciones.filter((rec) => {
    const clave = normalizarNombreCarrera(rec.nombre);
    if (!clave) return true;
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
}
