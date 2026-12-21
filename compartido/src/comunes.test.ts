import { describe, expect, it } from 'vitest';
import { EstadoCita, Fecha, HoraLocal, MotivoCancelacion, Respuesta, EstadoCupo, Prioridad, ErrorApi } from './comunes.js';

describe('HoraLocal', () => {
  it('acepta hora local sin zona', () => {
    expect(HoraLocal.safeParse('2026-12-17T10:00').success).toBe(true);
  });
  it('rechaza horas con zona o segundos', () => {
    expect(HoraLocal.safeParse('2026-12-17T10:00:00Z').success).toBe(false);
  });
  it('rechaza el formato con espacio', () => {
    expect(HoraLocal.safeParse('2026-12-17 10:00').success).toBe(false);
  });
  it('rechaza horas imposibles', () => {
    expect(HoraLocal.safeParse('2026-12-17T24:10').success).toBe(false);
    expect(HoraLocal.safeParse('2026-02-30T10:00').success).toBe(false);
  });
});

describe('Fecha', () => {
  it('acepta una fecha válida', () => {
    expect(Fecha.safeParse('2026-12-16').success).toBe(true);
  });
  it('rechaza fechas imposibles', () => {
    expect(Fecha.safeParse('2026-02-30').success).toBe(false);
  });
});

describe('enumeraciones', () => {
  it('EstadoCita tiene los valores de los CSV en orden', () => {
    expect(EstadoCita.options).toEqual(['agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio']);
  });
  it('motivos, respuestas, estados de cupo y prioridades', () => {
    expect(MotivoCancelacion.options).toEqual(['otra_hora', 'no_puede_asistir', 'ya_no_necesita', 'error_agendamiento', 'otro']);
    expect(Respuesta.options).toEqual(['acepta', 'rechaza', 'no_contesta']);
    expect(EstadoCupo.options).toEqual(['libre', 'en_oferta', 'recuperado', 'sin_candidatos', 'vencido']);
    expect(Prioridad.options).toEqual(['Alta', 'Media', 'Baja']);
  });
  it('ErrorApi exige codigo, regla y mensaje', () => {
    expect(ErrorApi.safeParse({ codigo: 'X', regla: 'R1', mensaje: 'm' }).success).toBe(true);
    expect(ErrorApi.safeParse({ codigo: 'X' }).success).toBe(false);
  });
});
