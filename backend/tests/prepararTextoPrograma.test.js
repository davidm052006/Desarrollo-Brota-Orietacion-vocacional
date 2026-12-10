const { prepararTextoPrograma } = require('../src/utils/prepararTextoPrograma');

describe('prepararTextoPrograma', () => {
  it('construye texto etiquetado con la institución y los datos del programa', () => {
    const institucion = { nombre: 'Instituto ABC' };
    const programa = {
      nombre: 'Ingeniería de Sistemas',
      tipo: 'Universidad',
      area_academica: 'Tecnología',
      duracion: '8 semestres',
      modalidad: 'Presencial',
      descripcion: 'Formación en desarrollo de software.',
      requisitos: 'Título de bachiller',
      costo_matricula: 1500000,
    };

    expect(prepararTextoPrograma(programa, institucion)).toBe([
      'Institución: Instituto ABC',
      'Programa: Ingeniería de Sistemas',
      'Tipo: Universidad',
      'Área académica: Tecnología',
      'Duración: 8 semestres',
      'Modalidad: Presencial',
      'Descripción: Formación en desarrollo de software.',
      'Requisitos: Título de bachiller',
      'Costo de matrícula: 1500000',
    ].join('\n'));
  });

  it('omite campos vacíos sin escribir null ni undefined', () => {
    const institucion = { nombre: 'Instituto ABC' };
    const programa = {
      nombre: 'Ingeniería de Sistemas',
      tipo: null,
      area_academica: '',
      duracion: undefined,
      modalidad: '   ',
      descripcion: null,
      requisitos: undefined,
      costo_matricula: null,
    };

    const texto = prepararTextoPrograma(programa, institucion);

    expect(texto).toBe([
      'Institución: Instituto ABC',
      'Programa: Ingeniería de Sistemas',
    ].join('\n'));
    expect(texto).not.toMatch(/null|undefined/);
  });
});
