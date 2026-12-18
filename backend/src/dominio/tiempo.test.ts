import { afterEach, describe, expect, it } from 'vitest';
import { aMinutos, desdeMinutos, diasEntre, fechaDe, seSolapan, sumarDias } from './tiempo.js';

const zonaOriginal = process.env.TZ;
afterEach(() => {
  process.env.TZ = zonaOriginal;
});

describe('tiempo', () => {
  it('mide minutos entre horas locales', () => {
    expect(aMinutos('2026-12-17T10:00') - aMinutos('2026-12-17T09:00')).toBe(60);
  });
  it('cruza días y años sin errores', () => {
    expect(desdeMinutos(aMinutos('2026-12-31T23:30') + 60)).toBe('2027-01-01T00:30');
  });
  it('obtiene la fecha de una hora', () => {
    expect(fechaDe('2026-12-16T12:00')).toBe('2026-12-16');
  });
  it('suma y resta días', () => {
    expect(sumarDias('2026-12-16', -90)).toBe('2026-09-17');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('cuenta días entre fechas', () => {
    expect(diasEntre('2026-11-28', '2026-12-16')).toBe(18);
  });
  it('usa intervalos semiabiertos: tocar el borde no es solaparse', () => {
    expect(
      seSolapan({ inicio: '2026-12-17T10:00', fin: '2026-12-17T10:30' }, { inicio: '2026-12-17T10:30', fin: '2026-12-17T11:00' }),
    ).toBe(false);
    expect(
      seSolapan({ inicio: '2026-12-17T10:00', fin: '2026-12-17T10:30' }, { inicio: '2026-12-17T10:15', fin: '2026-12-17T10:45' }),
    ).toBe(true);
  });
  it('no depende de la zona horaria del proceso', () => {
    process.env.TZ = 'America/Santiago';
    // 2026-04-05 es cambio de horario en Chile: el resultado debe seguir siendo exacto
    expect(aMinutos('2026-04-05T01:00') - aMinutos('2026-04-04T23:00')).toBe(120);
    expect(sumarDias('2026-09-06', 1)).toBe('2026-09-07');
  });
});
