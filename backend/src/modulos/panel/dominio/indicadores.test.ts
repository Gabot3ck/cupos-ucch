import { describe, expect, it } from 'vitest';
import { calcularIndicadores, type HoraBox } from './indicadores.js';

const AHORA = '2026-12-17T12:00';
const pasada: HoraBox = { box: 'B1', inicio: '2026-12-17T10:00' };
const futura: HoraBox = { box: 'B1', inicio: '2026-12-18T10:00' };
const calcular = (horasLiberadas: readonly HoraBox[], citasNuevasActivas: readonly HoraBox[] = [], canceladasTarde: readonly HoraBox[] = []) =>
  calcularIndicadores({ horasLiberadas, citasNuevasActivas, canceladasTarde, ahora: AHORA });

describe('calcularIndicadores', () => {
  it('la misma hora de box liberada dos veces cuenta una', () => {
    expect(calcular([futura, { ...futura }]).liberados).toBe(1);
  });
  it('la misma hora en otro box es otra hora liberada', () => {
    expect(calcular([futura, { ...futura, box: 'B2' }]).liberados).toBe(2);
  });
  it('recuperada: tiene una cita nueva activa a esa hora y en ese box', () => {
    expect(calcular([futura], [futura])).toEqual({ liberados: 1, recuperados: 1, enCurso: 0, perdidos: 0, vencidosSinRecuperar: 0, recuperacion: 1 });
  });
  it('sigue recuperada después de la hora', () => {
    expect(calcular([pasada], [pasada])).toMatchObject({ recuperados: 1, perdidos: 0 });
  });
  it('vencida sin recuperar es una pérdida', () => {
    expect(calcular([pasada])).toEqual({ liberados: 1, recuperados: 0, enCurso: 0, perdidos: 1, vencidosSinRecuperar: 1, recuperacion: 0 });
  });
  it('a la hora exacta de inicio ya no está en curso', () => {
    expect(calcular([{ box: 'B1', inicio: AHORA }])).toMatchObject({ enCurso: 0, perdidos: 1 });
  });
  it('sin horas liberadas no hay porcentaje', () => {
    expect(calcular([])).toEqual({ liberados: 0, recuperados: 0, enCurso: 0, perdidos: 0, vencidosSinRecuperar: 0, recuperacion: null });
  });
  it('una hora perdida por cancelación tardía no se cuenta también como vencida', () => {
    const otra: HoraBox = { ...pasada, box: 'B2' };
    expect(calcular([pasada, otra], [], [pasada])).toMatchObject({ perdidos: 2, vencidosSinRecuperar: 1 });
  });
  it('redondea la recuperación a 4 decimales', () => {
    expect(calcular([pasada, futura, { ...futura, box: 'B2' }], [futura]).recuperacion).toBe(0.3333);
  });
});
