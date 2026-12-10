import { describe, it, expect } from 'vitest';
import { normalizarNombreCarrera, quitarCarrerasRepetidas } from './nombreCarrera';

describe('normalizarNombreCarrera', () => {
  it('quita tildes, mayúsculas y espacios de más (igual que el backend)', () => {
    expect(normalizarNombreCarrera('  Ingeniería  de SISTEMAS ')).toBe('ingenieria de sistemas');
    expect(normalizarNombreCarrera('DISEÑO')).toBe('diseno');
    expect(normalizarNombreCarrera(undefined)).toBe('');
  });
});

describe('quitarCarrerasRepetidas', () => {
  it('deja la primera de cada carrera y conserva las que no tienen nombre', () => {
    const recs = [
      { id: 1, nombre: 'Derecho' },
      { id: 2, nombre: 'Medicina' },
      { id: 3, nombre: 'DERECHO' },
      { id: 4, nombre: '' },
    ];
    expect(quitarCarrerasRepetidas(recs).map((r) => r.id)).toEqual([1, 2, 4]);
  });
});
