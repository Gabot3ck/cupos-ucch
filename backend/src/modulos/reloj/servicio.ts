import type pg from 'pg';
import type { HoraLocal, Reloj } from '@cupos/compartido';
import { conTransaccion } from '../../db/pool.js';
import { exito, type Resultado } from '../../dominio/resultado.js';
import { HORA_INICIAL, HORA_MAXIMA, validarNuevaHora } from './dominio.js';

export const verReloj = (ahora: HoraLocal): Reloj => ({ ahora, minimo: HORA_INICIAL, maximo: HORA_MAXIMA });

/** Adelanta la hora simulada de la demo; bloquea la fila para que dos cambios no se crucen. */
export const adelantarReloj = (pool: pg.Pool, demoId: string, nueva: HoraLocal): Promise<Resultado<Reloj>> =>
  conTransaccion(pool, async (c) => {
    const actual = (await c.query<{ ahora: HoraLocal }>('select ahora_sim as ahora from demos where id = $1 for update', [demoId]))
      .rows[0]!.ahora;
    const r = validarNuevaHora(actual, nueva);
    if (!r.ok) return r;
    await c.query('update demos set ahora_sim = $2 where id = $1', [demoId, r.valor]);
    return exito(verReloj(r.valor));
  });
