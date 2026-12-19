import { describe, expect, it } from 'vitest';
import { evaluarRiesgo } from './riesgo.js';

const AHORA = '2026-12-16T12:00';

describe('R7: evaluarRiesgo', () => {
  it('cuenta ambos extremos: el día 90 y el día de hoy', () => {
    expect(evaluarRiesgo(['2026-09-17', '2026-12-16'], AHORA)).toEqual({ inasistencias90: 2, enRiesgo: true });
  });
  it('no cuenta el día 91', () => {
    expect(evaluarRiesgo(['2026-09-16', '2026-12-16'], AHORA)).toEqual({ inasistencias90: 1, enRiesgo: false });
  });
  it('no cuenta fechas futuras', () => {
    expect(evaluarRiesgo(['2026-12-16', '2026-12-17'], AHORA)).toEqual({ inasistencias90: 1, enRiesgo: false });
  });
  it('CA5: dos inasistencias en el historial dejan en riesgo', () => {
    expect(evaluarRiesgo(['2026-10-05', '2026-11-20'], AHORA)).toEqual({ inasistencias90: 2, enRiesgo: true });
  });
  it('una sola inasistencia no es riesgo', () => {
    expect(evaluarRiesgo(['2026-11-20'], AHORA)).toEqual({ inasistencias90: 1, enRiesgo: false });
  });
  it('sin inasistencias no hay riesgo', () => {
    expect(evaluarRiesgo([], AHORA)).toEqual({ inasistencias90: 0, enRiesgo: false });
  });
});
