const API_URL = import.meta.env.VITE_API_URL ?? '';

const leerJson = async (res) => {
  const contentType = res.headers?.get?.('content-type') ?? '';
  if (contentType && !contentType.includes('application/json')) {
    throw new Error('Respuesta no JSON del servidor');
  }
  return res.json();
};

export const obtenerProgramas = async ({ area, search, page = 1, limit = 24 } = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (area && area !== 'todos') params.set('area', area);
  if (search?.trim()) params.set('search', search.trim());

  try {
    const res  = await fetch(`${API_URL}/api/programas?${params}`);
    const json = await leerJson(res);
    if (!res.ok) return { success: false, error: json.error || json.message || `Error del servidor (${res.status})`, data: [], total: 0 };
    return json;
  } catch (e) {
    return { success: false, error: e.message, data: [], total: 0 };
  }
};

export const obtenerEstadisticas = async () => {
  try {
    const res  = await fetch(`${API_URL}/api/programas/stats`);
    const json = await leerJson(res);
    if (!res.ok) return { success: false, error: json.error || json.message || `Error del servidor (${res.status})`, total: 0, areas: [] };
    return json;
  } catch (e) {
    return { success: false, error: e.message, total: 0, areas: [] };
  }
};

// Una fila por carrera (Derecho · 48 instituciones). Mismos filtros que obtenerProgramas.
export const obtenerCarreras = async ({ area, search, page = 1, limit = 24 } = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (area && area !== 'todos') params.set('area', area);
  if (search?.trim()) params.set('search', search.trim());

  try {
    const res  = await fetch(`${API_URL}/api/programas/carreras?${params}`);
    const json = await leerJson(res);
    if (!res.ok) return { success: false, error: json.error || json.message || `Error del servidor (${res.status})`, data: [], total: 0 };
    return json;
  } catch (e) {
    return { success: false, error: e.message, data: [], total: 0 };
  }
};

// Las instituciones que ofrecen una carrera. `clave` es la que trae cada carrera.
export const obtenerOpcionesCarrera = async (clave, { ciudad, modalidad } = {}) => {
  const params = new URLSearchParams();
  if (ciudad) params.set('ciudad', ciudad);
  if (modalidad) params.set('modalidad', modalidad);
  const query = params.toString() ? `?${params}` : '';

  try {
    const res  = await fetch(`${API_URL}/api/programas/carreras/${encodeURIComponent(clave)}/opciones${query}`);
    const json = await leerJson(res);
    if (!res.ok) return { success: false, error: json.error || json.message || `Error del servidor (${res.status})`, data: [], total: 0 };
    return json;
  } catch (e) {
    return { success: false, error: e.message, data: [], total: 0 };
  }
};
