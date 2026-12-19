import { describe, expect, it } from 'vitest';
import { MINUTOS_PARA_LIBERAR, liberaCupo } from './liberacion.js';

describe('R2: liberaCupo', () => {
  it('exige 60 minutos de anticipación', () => {
    expect(MINUTOS_PARA_LIBERAR).toBe(60);
  });
  it.each([
    ['2026-12-17T08:59', true, 61],
    ['2026-12-17T09:00', true, 60],
    ['2026-12-17T09:01', false, 59],
    ['2026-12-17T09:30', false, 30], // CA3
  ])('cancelada a las %s → %s (%i min antes)', (canceladaEn, esperado) => {
    expect(liberaCupo('2026-12-17T10:00', canceladaEn)).toBe(esperado);
  });
});
