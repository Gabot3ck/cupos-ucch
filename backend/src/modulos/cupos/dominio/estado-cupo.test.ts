import { describe, expect, it } from 'vitest';
import type { EstadoCupo } from '@cupos/compartido';
import type { Elegible } from './candidatos.js';
import { estadoCupo, validarNuevaOferta, type OfertaVista } from './estado-cupo.js';

const INICIO = '2026-12-17T10:00';
const ANTES = '2026-12-17T09:59';
const oferta = (cambios: Partial<OfertaVista> = {}): OfertaVista => ({
  ofertaId: '1',
  pacienteId: 'PAC-022',
  respuesta: null,
  sinEfecto: false,
  ...cambios,
});
const estado = (ofertas: readonly OfertaVista[], { ahora = ANTES, quedanCandidatos = true } = {}) =>
  estadoCupo({ inicio: INICIO, ahora, ofertas, quedanCandidatos });

describe('estadoCupo', () => {
  it('libre: sin ofertas y con candidatos', () => {
    expect(estado([])).toBe('libre');
  });
  it('en_oferta: hay una oferta sin responder', () => {
    expect(estado([oferta({ ofertaId: '1', respuesta: 'rechaza' }), oferta({ ofertaId: '2', pacienteId: 'PAC-014' })])).toBe('en_oferta');
  });
  it('en_oferta aunque no quede nadie más a quien ofrecer', () => {
    expect(estado([oferta()], { quedanCandidatos: false })).toBe('en_oferta');
  });
  it('sin_candidatos: todas respondidas y no queda nadie', () => {
    expect(estado([oferta({ respuesta: 'no_contesta' })], { quedanCandidatos: false })).toBe('sin_candidatos');
  });
  it('una oferta sin efecto no cuenta como abierta', () => {
    expect(estado([oferta({ sinEfecto: true })])).toBe('libre');
  });
  it('vencido desde la hora exacta de inicio', () => {
    expect(estado([], { ahora: INICIO })).toBe('vencido');
  });
  it('vencido aunque tenga una oferta abierta', () => {
    expect(estado([oferta()], { ahora: INICIO })).toBe('vencido');
  });
  it('recuperado se mantiene después de la hora', () => {
    expect(estado([oferta({ respuesta: 'acepta' })], { ahora: INICIO, quedanCandidatos: false })).toBe('recuperado');
  });
});

describe('validarNuevaOferta', () => {
  const primero: Elegible = {
    pacienteId: 'PAC-022',
    especialidadCodigo: 3,
    prioridad: 'Alta',
    fechaIngreso: '2026-11-28',
    centroId: 'CEN-01',
    posicion: 1,
    diasEsperando: 18,
    otraOfertaAbierta: false,
    respondioEseDia: null,
  };

  it('acepta ofrecer a la primera persona de la lista', () => {
    expect(validarNuevaOferta({ estado: 'libre', primero, pacienteEsperado: 'PAC-022' })).toEqual({ ok: true, valor: primero });
  });

  it.each<[EstadoCupo, string, string]>([
    ['recuperado', 'CUPO_RECUPERADO', 'R5'],
    ['vencido', 'CUPO_VENCIDO', 'VENCIMIENTO'],
    ['en_oferta', 'OFERTA_EN_CURSO', 'R5'],
    ['sin_candidatos', 'SIN_CANDIDATOS', 'R4'],
  ])('con el cupo %s rechaza con %s', (estadoActual, codigo, regla) => {
    expect(validarNuevaOferta({ estado: estadoActual, primero, pacienteEsperado: 'PAC-022' })).toMatchObject({
      ok: false,
      error: { codigo, regla, http: 409 },
    });
  });

  it('sin primera persona no hay a quién ofrecer', () => {
    expect(validarNuevaOferta({ estado: 'libre', primero: undefined, pacienteEsperado: 'PAC-022' })).toMatchObject({
      error: { codigo: 'SIN_CANDIDATOS' },
    });
  });

  it('si la lista cambió, dice a quién corresponde ahora', () => {
    expect(validarNuevaOferta({ estado: 'libre', primero, pacienteEsperado: 'PAC-014' })).toEqual({
      ok: false,
      error: {
        codigo: 'CANDIDATO_CAMBIO',
        regla: 'R3',
        mensaje: 'La lista cambió: ahora corresponde ofrecer a PAC-022. Revisa el orden actualizado.',
        http: 409,
      },
    });
  });
});
