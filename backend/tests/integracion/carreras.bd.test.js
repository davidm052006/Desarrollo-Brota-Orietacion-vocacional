// Funciones SQL listar_carreras y opciones_carrera contra la BD real
// (migración 20261202000000_carreras_agrupadas.sql). Se saltan sin
// DATABASE_URL, igual que programas.bd.test.js.
const {
  describeBD, consultar, limpiar, cerrar,
} = require('../helpers/bdPruebas');

describeBD('carreras agrupadas (BD real)', () => {
  let repo;
  beforeAll(() => {
    repo = require('../../src/repositories/programasRepository');
  });

  beforeEach(() => limpiar(['programas', 'instituciones']));
  afterAll(cerrar);

  async function crearInstitucion(nombre, ciudad = 'Montería') {
    const [fila] = await consultar(
      "INSERT INTO instituciones (nombre, ciudad, tipo) VALUES ($1, $2, 'Universidad') RETURNING id",
      [nombre, ciudad],
    );
    return fila.id;
  }

  async function crearPrograma({ nombre, area = 'juridico', activo = true, institucionId = null, modalidad = 'Presencial' }) {
    await consultar(
      `INSERT INTO programas (nombre, area_academica, activo, institucion_id, modalidad)
       VALUES ($1, $2, $3, $4, $5)`,
      [nombre, area, activo, institucionId, modalidad],
    );
  }

  it('CAR-BD-01 agrupa el mismo nombre escrito distinto y cuenta instituciones', async () => {
    const u1 = await crearInstitucion('U1');
    const u2 = await crearInstitucion('U2', 'Bogotá');
    const u3 = await crearInstitucion('U3', 'Bogotá');
    await crearPrograma({ nombre: 'Derecho', institucionId: u1 });
    await crearPrograma({ nombre: 'DERECHO', institucionId: u2, modalidad: 'Virtual' });
    await crearPrograma({ nombre: ' Derecho ', institucionId: u3 });
    await crearPrograma({ nombre: 'Derecho', institucionId: u3, activo: false });
    await crearPrograma({ nombre: 'Ciencia Política', institucionId: u1 });

    const { data, count, error } = await repo.listarCarreras();

    expect(error).toBeNull();
    expect(count).toBe(2);
    expect(data[0]).toMatchObject({
      clave: 'derecho',
      nombre: 'Derecho',
      total_instituciones: 3,
      total_programas: 3,
      total_ciudades: 2,
    });
    expect(data[0].modalidades.sort()).toEqual(['Presencial', 'Virtual']);
    expect(data[1].clave).toBe('ciencia politica');
  });

  it('CAR-BD-02 la búsqueda ignora tildes y mayúsculas, y "%" no es comodín', async () => {
    await crearPrograma({ nombre: 'Ingeniería de Sistemas', area: 'tecnologia' });
    await crearPrograma({ nombre: 'Medicina', area: 'salud' });

    const sinTilde = await repo.listarCarreras({ search: 'INGENIERIA' });
    const comodin = await repo.listarCarreras({ search: '%' });
    const porArea = await repo.listarCarreras({ area: 'salud' });

    expect(sinTilde.data.map((c) => c.nombre)).toEqual(['Ingeniería de Sistemas']);
    expect(comodin.data).toEqual([]);
    expect(porArea.data.map((c) => c.nombre)).toEqual(['Medicina']);
  });

  it('CAR-BD-03 pagina y el total cuenta todas las carreras', async () => {
    for (const nombre of ['A', 'B', 'C', 'D', 'E']) await crearPrograma({ nombre });

    const pagina = await repo.listarCarreras({ offset: 2, limit: 2 });

    expect(pagina.data.map((c) => c.nombre)).toEqual(['C', 'D']);
    expect(pagina.count).toBe(5);
  });

  it('CAR-BD-04 opciones_carrera trae las instituciones y filtra por ciudad y modalidad', async () => {
    const u1 = await crearInstitucion('Universidad de Córdoba');
    const u2 = await crearInstitucion('Universidad Nacional', 'Bogotá');
    await crearPrograma({ nombre: 'Derecho', institucionId: u1 });
    await crearPrograma({ nombre: 'DERECHO', institucionId: u2, modalidad: 'Virtual' });
    await crearPrograma({ nombre: 'Medicina', institucionId: u1 });

    const todas = await repo.opcionesCarrera('Derecho');
    const bogota = await repo.opcionesCarrera('derecho', { ciudad: 'Bogotá' });
    const virtual = await repo.opcionesCarrera('derecho', { modalidad: 'Virtual' });

    expect(todas.error).toBeNull();
    expect(todas.data.map((o) => o.instituciones.nombre)).toEqual(['Universidad Nacional', 'Universidad de Córdoba']);
    expect(bogota.data.map((o) => o.instituciones.ciudad)).toEqual(['Bogotá']);
    expect(virtual.data).toHaveLength(1);
    expect(virtual.data[0]).toMatchObject({ nombre: 'DERECHO', modalidad: 'Virtual' });
  });
});
