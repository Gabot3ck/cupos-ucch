import { describe, expect, it } from 'vitest';
import { conTransaccion } from './pool.js';
import { exito, fallo } from '../dominio/resultado.js';
import type pg from 'pg';

/** Pool falso que registra las sentencias de control de transacción. */
const poolFalso = () => {
  const log: string[] = [];
  let liberado = false;
  const cliente = {
    query: async (sql: string) => {
      log.push(sql);
      return { rows: [] };
    },
    release: () => {
      liberado = true;
    },
  };
  const pool = { connect: async () => cliente } as unknown as pg.Pool;
  return { pool, log, liberado: () => liberado };
};

const errorDePrueba = { codigo: 'X', regla: 'R1', mensaje: 'm', http: 409 } as const;

describe('conTransaccion', () => {
  it('confirma cuando el resultado es exitoso', async () => {
    const f = poolFalso();
    const r = await conTransaccion(f.pool, async () => exito(1));
    expect(r).toEqual({ ok: true, valor: 1 });
    expect(f.log).toEqual(['begin', 'commit']);
    expect(f.liberado()).toBe(true);
  });

  it('revierte cuando una regla falla', async () => {
    const f = poolFalso();
    const r = await conTransaccion(f.pool, async () => fallo(errorDePrueba));
    expect(r).toEqual({ ok: false, error: errorDePrueba });
    expect(f.log).toEqual(['begin', 'rollback']);
    expect(f.liberado()).toBe(true);
  });

  it('revierte y relanza ante una excepción', async () => {
    const f = poolFalso();
    await expect(
      conTransaccion(f.pool, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(f.log).toEqual(['begin', 'rollback']);
    expect(f.liberado()).toBe(true);
  });
});
