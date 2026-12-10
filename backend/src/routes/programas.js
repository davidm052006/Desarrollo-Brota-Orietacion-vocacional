const express = require('express');
const router  = express.Router();
const {
  obtenerProgramas,
  obtenerEstadisticas,
  obtenerCarreras,
  obtenerOpcionesCarrera,
} = require('../controllers/programasController');

// GET /api/programas/stats   — conteo total + por área
router.get('/stats', obtenerEstadisticas);

// GET /api/programas/carreras — una fila por carrera, agrupada por nombre ?area=&search=&page=&limit=
router.get('/carreras', obtenerCarreras);

// GET /api/programas/carreras/:clave/opciones — instituciones de esa carrera ?ciudad=&modalidad=
router.get('/carreras/:clave/opciones', obtenerOpcionesCarrera);

// GET /api/programas         — lista paginada con filtros ?area=&search=&page=&limit=
router.get('/', obtenerProgramas);

module.exports = router;
