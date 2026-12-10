const reintentar = require('../src/utils/reintentar');

describe('reintentar', () => {
  const esperar = jest.fn().mockResolvedValue();

  beforeEach(() => {
    esperar.mockClear();
  });

  it('devuelve el resultado sin esperar si la operación funciona al primer intento', async () => {
    const operacion = jest.fn().mockResolvedValue('guardado');

    await expect(reintentar(operacion, esperar)).resolves.toBe('guardado');

    expect(operacion).toHaveBeenCalledTimes(1);
    expect(esperar).not.toHaveBeenCalled();
  });

  it('reintenta una operación fallida y devuelve el resultado si luego funciona', async () => {
    const operacion = jest.fn()
      .mockRejectedValueOnce(new Error('fallo temporal'))
      .mockResolvedValue('guardado');

    await expect(reintentar(operacion, esperar)).resolves.toBe('guardado');

    expect(operacion).toHaveBeenCalledTimes(2);
    expect(esperar).toHaveBeenCalledWith(1000);
  });

  it('propaga el error después de tres intentos y espera 1 y 2 segundos', async () => {
    const error = new Error('fallo persistente');
    const operacion = jest.fn().mockRejectedValue(error);

    await expect(reintentar(operacion, esperar)).rejects.toBe(error);

    expect(operacion).toHaveBeenCalledTimes(3);
    expect(esperar.mock.calls.map(([milisegundos]) => milisegundos)).toEqual([1000, 2000]);
  });
});