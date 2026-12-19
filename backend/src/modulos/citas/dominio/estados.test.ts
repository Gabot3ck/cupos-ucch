import { describe, expect, it } from 'vitest';
import { EstadoCita } from '@cupos/compartido';
import { accionesPermitidas, validarCambio, validarLlegada, type CitaEstado } from './estados.js';

const INICIO = '2026-12-17T10:00';
const ANTES = '2026-12-17T09:59';
const PRIMER_MINUTO_DEL_DIA = '2026-12-17T00:00';
const DIA_ANTERIOR = '2026-12-16T23:59';
const cita = (estado: EstadoCita): CitaEstado => ({ estado, inicio: INICIO });

// Las 7 transiciones del enunciado, escritas a mano: todo lo demás se rechaza.
const VALIDAS: readonly string[] = [
  'agendada → confirmada',
  'agendada → cancelada',
  'agendada → no_asistio',
  'confirmada → llego',
  'confirmada → cancelada',
  'confirmada → no_asistio',
  'llego → atendida',
];
const COMBINACIONES = EstadoCita.options.flatMap((de) =>
  EstadoCita.options.map((a) => ({ de, a, valida: VALIDAS.includes(`${de} → ${a}`) })),
);

describe('R1: validarCambio', () => {
  it('prueba las 36 combinaciones, con 7 válidas', () => {
    expect(COMBINACIONES).toHaveLength(36);
    expect(COMBINACIONES.filter((c) => c.valida)).toHaveLength(7);
  });

  it.each(COMBINACIONES)('$de → $a: válida = $valida', ({ de, a, valida }) => {
    const r = validarCambio(cita(de), a, INICIO);
    if (valida) expect(r).toEqual({ ok: true, valor: a });
    else expect(r).toMatchObject({ ok: false, error: { codigo: 'TRANSICION_INVALIDA', regla: 'R1', http: 409 } });
  });

  it('explica que desde un estado final no hay cambios (CA4)', () => {
    const r = validarCambio(cita('atendida'), 'no_asistio', INICIO);
    expect(!r.ok && r.error.mensaje).toBe('No se puede pasar de atendida a no_asistio. Desde atendida no hay cambios posibles.');
  });

  it('nombra los destinos válidos al rechazar', () => {
    const r = validarCambio(cita('agendada'), 'llego', INICIO);
    expect(!r.ok && r.error.mensaje).toBe(
      'No se puede pasar de agendada a llego. Desde agendada se puede pasar a: confirmada, cancelada, no_asistio.',
    );
  });

  it.each(['agendada', 'confirmada'] as const)('rechaza no_asistio desde %s un minuto antes de la hora', (estado) => {
    const r = validarCambio(cita(estado), 'no_asistio', ANTES);
    expect(r).toEqual({
      ok: false,
      error: {
        codigo: 'NO_ASISTIO_ANTES_DE_HORA',
        regla: 'R1',
        mensaje: 'Solo se puede marcar no asistió desde la hora de inicio (17-12 10:00).',
        http: 409,
      },
    });
  });

  it('la llegada se acepta desde el primer minuto del día de la cita, no antes', () => {
    expect(validarCambio(cita('confirmada'), 'llego', PRIMER_MINUTO_DEL_DIA)).toEqual({ ok: true, valor: 'llego' });
    expect(validarCambio(cita('confirmada'), 'llego', DIA_ANTERIOR)).toEqual({
      ok: false,
      error: {
        codigo: 'LLEGADA_ANTES_DEL_DIA',
        regla: 'R1',
        mensaje: 'Solo se puede registrar la llegada el día de la cita (17-12).',
        http: 409,
      },
    });
  });

  it('una transición inválida se informa como tal aunque falte para la hora', () => {
    expect(validarCambio(cita('atendida'), 'no_asistio', ANTES)).toMatchObject({ error: { codigo: 'TRANSICION_INVALIDA' } });
  });
});

describe('validarLlegada', () => {
  it('desde confirmada registra solo la llegada', () => {
    expect(validarLlegada(cita('confirmada'), INICIO)).toEqual({ ok: true, valor: ['llego'] });
  });
  it('desde agendada confirma y registra la llegada', () => {
    expect(validarLlegada(cita('agendada'), INICIO)).toEqual({ ok: true, valor: ['confirmada', 'llego'] });
  });
  it.each(['agendada', 'confirmada'] as const)('desde %s se rechaza antes del día de la cita', (estado) => {
    expect(validarLlegada(cita(estado), DIA_ANTERIOR)).toMatchObject({ ok: false, error: { codigo: 'LLEGADA_ANTES_DEL_DIA' } });
  });
  it.each(['llego', 'atendida', 'cancelada', 'no_asistio'] as const)('desde %s se rechaza', (estado) => {
    expect(validarLlegada(cita(estado), INICIO)).toMatchObject({
      ok: false,
      error: { codigo: 'TRANSICION_INVALIDA', regla: 'R1', http: 409 },
    });
  });
});

describe('accionesPermitidas', () => {
  it.each([
    ['agendada', DIA_ANTERIOR, ['confirmada', 'cancelada']],
    ['confirmada', DIA_ANTERIOR, ['cancelada']],
    ['agendada', ANTES, ['confirmada', 'cancelada', 'confirmar_y_llegar']],
    ['agendada', INICIO, ['confirmada', 'cancelada', 'no_asistio', 'confirmar_y_llegar']],
    ['confirmada', ANTES, ['llego', 'cancelada']],
    ['confirmada', INICIO, ['llego', 'cancelada', 'no_asistio']],
    ['llego', INICIO, ['atendida']],
    ['atendida', INICIO, []],
    ['cancelada', INICIO, []],
    ['no_asistio', INICIO, []],
  ] as const)('%s a las %s → %j', (estado, ahora, esperado) => {
    expect(accionesPermitidas(cita(estado), ahora)).toEqual(esperado);
  });
});
