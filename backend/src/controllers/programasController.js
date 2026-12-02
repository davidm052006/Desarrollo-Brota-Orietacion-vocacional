const programasRepository = require('../repositories/programasRepository');
const { responderErrorInterno } = require('../utils/errorInterno');

const obtenerProgramas = async (req, res) => {
  const { area, search = '', page = 1, limit = 24 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const { data, error, count } = await programasRepository.listarActivos({
    area,
    search,
    offset,
    limit: parseInt(limit),
  });

  if (error) return responderErrorInterno(res, 'programasController', error);

  return res.json({
    success: true,
    data: data ?? [],
    total: count ?? 0,
    page: parseInt(page),
    limit: parseInt(limit),
    totalPages: Math.ceil((count ?? 0) / parseInt(limit)),
  });
};

const obtenerEstadisticas = async (req, res) => {
  const AREAS = [
    'tecnologia','salud','educacion','administrativo','ciencias',
    'juridico','social','humanidades','ambiental','negocios',
    'diseño','arte','comunicacion','deporte',
  ];

  try {
    const conteos = await Promise.all(
      AREAS.map(async (area) => {
        const { count } = await programasRepository.contarActivos(area);
        return { area, count: count ?? 0 };
      })
    );

    const { count: total } = await programasRepository.contarActivos();

    return res.json({ success: true, total: total ?? 0, areas: conteos });
  } catch (err) {
    return responderErrorInterno(res, 'programasController', err);
  }
};

// Lee page/limit de la query con valores seguros (enteros positivos, limit ≤ 100).
function leerPaginacion(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 24, 1), 100);
  return { page, limit, offset: (page - 1) * limit };
}

// GET /api/programas/carreras — una tarjeta por carrera ("Derecho · 48 instituciones")
const obtenerCarreras = async (req, res) => {
  const { area, search = '' } = req.query;
  const { page, limit, offset } = leerPaginacion(req.query);

  const { data, error, count } = await programasRepository.listarCarreras({
    area,
    search: String(search),
    offset,
    limit,
  });

  if (error) return responderErrorInterno(res, 'programasController', error);

  return res.json({
    success: true,
    data: data ?? [],
    total: count ?? 0,
    page,
    limit,
    totalPages: Math.ceil((count ?? 0) / limit),
  });
};

// GET /api/programas/carreras/:clave/opciones?ciudad=&modalidad=
// Las instituciones que ofrecen esa carrera.
const obtenerOpcionesCarrera = async (req, res) => {
  const clave = String(req.params.clave ?? '').trim();
  if (!clave || clave.length > 200) {
    return res.status(400).json({ success: false, message: 'Carrera no válida' });
  }

  const { ciudad, modalidad } = req.query;
  const { data, error } = await programasRepository.opcionesCarrera(clave, {
    ciudad: typeof ciudad === 'string' ? ciudad : undefined,
    modalidad: typeof modalidad === 'string' ? modalidad : undefined,
  });

  if (error) return responderErrorInterno(res, 'programasController', error);

  return res.json({ success: true, data: data ?? [], total: (data ?? []).length });
};

module.exports = {
  obtenerProgramas,
  obtenerEstadisticas,
  obtenerCarreras,
  obtenerOpcionesCarrera,
};
