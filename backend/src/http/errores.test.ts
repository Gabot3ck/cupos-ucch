import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { manejadorErrores, traducirErrorPg } from './errores.js';

const pgError = (code: string, constraint?: string) => Object.assign(new Error('pg'), { code, constraint });

describe('traducirErrorPg', () => {
  it.each([
    ['23P01', 'citas_box_sin_solape', 'BOX_OCUPADO', 'R6'],
    ['23P01', 'citas_paciente_sin_solape', 'PACIENTE_CON_CITA', 'R4'],
    ['23505', 'ofertas_un_paciente_por_cupo', 'OFERTA_DUPLICADA', 'R5'],
    ['23505', 'respuestas_oferta_pkey', 'OFERTA_YA_RESPONDIDA', 'R5'],
  ])('%s en %s → %s (%s)', (code, constraint, codigo, regla) => {
    expect(traducirErrorPg(pgError(code, constraint))).toMatchObject({ codigo, regla, http: 409 });
  });

  it('devuelve null para otros errores', () => {
    expect(traducirErrorPg(pgError('23505', 'otra_restriccion'))).toBeNull();
    expect(traducirErrorPg(new Error('cualquiera'))).toBeNull();
    expect(traducirErrorPg('texto')).toBeNull();
  });
});

describe('manejadorErrores', () => {
  const responder = (err: unknown) => {
    const res = { status: vi.fn(), json: vi.fn() };
    res.status.mockReturnValue(res);
    manejadorErrores(err, {} as Request, res as unknown as Response, vi.fn() as NextFunction);
    return { estado: res.status.mock.calls[0]?.[0], cuerpo: res.json.mock.calls[0]?.[0] };
  };

  it('responde 400 si el cuerpo no es JSON válido', () => {
    expect(responder({ type: 'entity.parse.failed' })).toMatchObject({ estado: 400, cuerpo: { codigo: 'JSON_INVALIDO' } });
  });

  it('responde 413 si el cuerpo supera el límite', () => {
    expect(responder({ type: 'entity.too.large' })).toMatchObject({
      estado: 413,
      cuerpo: { codigo: 'CUERPO_DEMASIADO_GRANDE', regla: 'ENTRADA' },
    });
  });

  it('responde 409 con la regla cuando la base rechaza un solape conocido', () => {
    expect(responder(pgError('23P01', 'citas_box_sin_solape'))).toEqual({
      estado: 409,
      cuerpo: { codigo: 'BOX_OCUPADO', regla: 'R6', mensaje: expect.any(String) },
    });
  });

  it('responde 500 sin detalles internos y registra el error ante un fallo inesperado', () => {
    const registro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('detalle interno de la base');
    const { estado, cuerpo } = responder(err);
    expect(estado).toBe(500);
    expect(cuerpo).toMatchObject({ codigo: 'ERROR_INTERNO', regla: 'SERVIDOR' });
    expect(JSON.stringify(cuerpo)).not.toContain('detalle interno');
    expect(registro).toHaveBeenCalledWith(err);
    registro.mockRestore();
  });
});
