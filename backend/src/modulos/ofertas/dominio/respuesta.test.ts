import { describe, expect, it } from 'vitest';
import type { Respuesta } from '@cupos/compartido';
import { validarRespuesta } from './respuesta.js';

const INICIO = '2026-12-17T10:00';
const ANTES = '2026-12-17T09:59';
const validar = (respuesta: Respuesta, cambios: Partial<Parameters<typeof validarRespuesta>[0]> = {}) =>
  validarRespuesta({ respuesta, yaRespondida: false, sinEfecto: false, inicio: INICIO, ahora: ANTES, ...cambios });

describe('R5: validarRespuesta', () => {
  it.each([
    ['rechaza', ANTES, true],
    ['no_contesta', ANTES, true],
    ['acepta', ANTES, false],
    ['rechaza', INICIO, false],
    ['no_contesta', INICIO, false],
  ] as const)('%s a las %s → pasar a la siguiente persona: %s', (respuesta, ahora, pasarASiguiente) => {
    expect(validar(respuesta, { ahora })).toEqual({ ok: true, valor: { pasarASiguiente } });
  });

  it('no se puede aceptar desde la hora de inicio', () => {
    expect(validar('acepta', { ahora: INICIO })).toMatchObject({
      ok: false,
      error: { codigo: 'CUPO_VENCIDO', regla: 'VENCIMIENTO', http: 409 },
    });
  });

  it.each(['acepta', 'rechaza', 'no_contesta'] as const)('una oferta ya respondida no admite %s', (respuesta) => {
    expect(validar(respuesta, { yaRespondida: true })).toMatchObject({
      ok: false,
      error: { codigo: 'OFERTA_YA_RESPONDIDA', regla: 'R5', http: 409 },
    });
  });

  it.each(['acepta', 'rechaza', 'no_contesta'] as const)('una oferta sin efecto no admite %s', (respuesta) => {
    const r = validar(respuesta, { sinEfecto: true });
    expect(r).toMatchObject({ ok: false, error: { codigo: 'OFERTA_SIN_EFECTO', regla: 'R5', http: 409 } });
    expect(!r.ok && r.error.mensaje).toContain('Esta persona ya aceptó otro cupo.');
  });
});
