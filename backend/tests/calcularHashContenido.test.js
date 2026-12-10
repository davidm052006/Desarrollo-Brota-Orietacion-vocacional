const { calcularHashContenido } = require('../src/utils/calcularHashContenido');

describe('calcularHashContenido', () => {
  it('devuelve el mismo hash para el mismo texto', () => {
    const texto = 'Programa: Ingeniería de Sistemas';

    expect(calcularHashContenido(texto)).toBe(calcularHashContenido(texto));
  });

  it('devuelve hashes distintos cuando cambia el texto', () => {
    const textoOriginal = 'Programa: Ingeniería de Sistemas';
    const textoActualizado = 'Programa: Ingeniería de Software';

    expect(calcularHashContenido(textoOriginal)).not.toBe(calcularHashContenido(textoActualizado));
  });
});
