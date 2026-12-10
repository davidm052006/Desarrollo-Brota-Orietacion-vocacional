// Observación 2 de la evaluación (25 nov): las recomendaciones no deben
// repetir la misma carrera en varias instituciones.
const { crearSupabaseFake } = require('../helpers/supabaseFake');
const {
  generarRecomendaciones,
  quitarCarrerasRepetidas,
} = require('../../src/utils/algoritmoRecomendacion');
const { normalizarNombreCarrera } = require('../../src/utils/nombreCarrera');

const perfil = {
  categoriaPrincipal: 'juridico',
  categoriaSecundaria: 'social',
  scores: [
    { categoria: 'juridico', puntos: 6 },
    { categoria: 'social', puntos: 3 },
    { categoria: 'arte', puntos: 1 },
  ],
};

const programa = (id, nombre, area, extra = {}) => ({
  id, nombre, tipo: 'Universitaria', area_academica: area, ...extra,
});

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('normalizarNombreCarrera', () => {
  it('quita tildes, mayúsculas y espacios de más', () => {
    expect(normalizarNombreCarrera('  Ingeniería  de SISTEMAS ')).toBe('ingenieria de sistemas');
    expect(normalizarNombreCarrera('DISEÑO')).toBe('diseno');
    expect(normalizarNombreCarrera(null)).toBe('');
  });
});

describe('quitarCarrerasRepetidas', () => {
  it('deja el primero de cada carrera, respeta las claves ya vistas y no descarta los sin nombre', () => {
    const vistas = new Set(['medicina']);
    const resultado = quitarCarrerasRepetidas([
      { programa: { nombre: 'Derecho' } },
      { programa: { nombre: 'DERECHO ' } },
      { programa: { nombre: 'Medicina' } },
      { programa: { nombre: 'Psicología' } },
      { programa: { nombre: '' } },
    ], vistas);

    expect(resultado.map((c) => c.programa.nombre)).toEqual(['Derecho', 'Psicología', '']);
    expect([...vistas]).toEqual(['medicina', 'derecho', 'psicologia']);
  });
});

describe('generarRecomendaciones sin carreras repetidas', () => {
  it('Derecho en 5 universidades cuenta como una sola recomendación', async () => {
    const db = crearSupabaseFake();
    db.responder('programas', {
      data: [
        programa('d1', 'Derecho', 'juridico'),
        programa('d2', 'DERECHO', 'juridico'),
        programa('d3', 'Derecho ', 'juridico'),
        programa('d4', 'derecho', 'juridico'),
        programa('d5', 'Derecho', 'juridico'),
        programa('c1', 'Ciencia Política', 'juridico'),
      ],
    })
      .responder('programas', { data: [programa('s1', 'Trabajo Social', 'social')] })
      .responder('programas', { data: [programa('a1', 'Artes Plásticas', 'arte')] });

    await generarRecomendaciones('res-1', perfil, db);

    const [filas] = db.argumentos('recomendaciones', 'insert');
    const ids = filas.map((f) => f.programa_id);
    expect(ids.filter((id) => id.startsWith('d'))).toHaveLength(1);
    expect(ids).toEqual(expect.arrayContaining(['c1', 's1', 'a1']));
    expect(filas).toHaveLength(4);
  });

  it('se queda con el programa de mayor compatibilidad de cada carrera', async () => {
    const db = crearSupabaseFake();
    db.responder('programas', {
      data: [
        programa('d-sin-datos', 'Derecho', 'juridico'),
        programa('d-completo', 'Derecho', 'juridico', {
          duracion: '10 semestres', modalidad: 'Presencial', descripcion: 'x',
        }),
      ],
    });

    await generarRecomendaciones('res-1', perfil, db);

    const [filas] = db.argumentos('recomendaciones', 'insert');
    expect(filas.map((f) => f.programa_id)).toEqual(['d-completo']);
  });

  it('una carrera que ya salió en la categoría principal no se repite en la secundaria', async () => {
    const db = crearSupabaseFake();
    db.responder('programas', { data: [programa('j1', 'Criminalística', 'juridico')] })
      .responder('programas', { data: [
        programa('s1', 'Criminalística', 'social'),
        programa('s2', 'Sociología', 'social'),
      ] });

    await generarRecomendaciones('res-1', perfil, db);

    const [filas] = db.argumentos('recomendaciones', 'insert');
    expect(filas.map((f) => f.programa_id)).toEqual(['j1', 's2']);
  });
});
