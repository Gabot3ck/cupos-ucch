import { describe, expect, it } from 'vitest';
import { HORA_INICIAL, HORA_MAXIMA, validarNuevaHora } from './dominio.js';

describe('validarNuevaHora', () => {
  it('fija el rango de la demo', () => {
    expect([HORA_INICIAL, HORA_MAXIMA]).toEqual(['2026-12-16T12:00', '2026-12-18T18:00']);
  });
  it('rechaza retroceder', () => {
    expect(validarNuevaHora('2026-12-16T12:00', '2026-12-16T11:59')).toMatchObject({
      ok: false,
      error: { codigo: 'RELOJ_ATRAS', regla: 'RELOJ', http: 409 },
    });
  });
  it('rechaza pasar del 18-12 a las 18:00', () => {
    const r = validarNuevaHora('2026-12-16T12:00', '2026-12-18T18:01');
    expect(r).toMatchObject({ ok: false, error: { codigo: 'RELOJ_FUERA_DE_RANGO', http: 409 } });
    expect(!r.ok && r.error.mensaje).toContain('18-12 18:00');
  });
  it('acepta avanzar hasta el máximo', () => {
    expect(validarNuevaHora('2026-12-16T12:00', '2026-12-18T18:00')).toEqual({ ok: true, valor: '2026-12-18T18:00' });
  });
  it('acepta la misma hora sin cambios', () => {
    expect(validarNuevaHora('2026-12-16T12:00', '2026-12-16T12:00')).toEqual({ ok: true, valor: '2026-12-16T12:00' });
  });
});
