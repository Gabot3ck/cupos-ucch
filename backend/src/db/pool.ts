import pg from 'pg';
import type { Resultado } from '../dominio/resultado.js';

// Las horas de la agenda son locales de Chile y se guardan sin zona horaria.
// Se leen como texto para que nunca pasen por un Date con zona.
const TIMESTAMP_SIN_ZONA = 1114;
const DATE = 1082;
pg.types.setTypeParser(TIMESTAMP_SIN_ZONA, (s: string) => s.slice(0, 16).replace(' ', 'T'));
pg.types.setTypeParser(DATE, (s: string) => s);

/** Lo único que necesitan las funciones de acceso a datos. */
export type Consulta = Pick<pg.PoolClient, 'query'>;

export const crearPool = (url: string): pg.Pool => new pg.Pool({ connectionString: url, max: 10 });

/**
 * Ejecuta `fn` en una transacción: confirma si el resultado es exitoso y
 * revierte si una regla falla o si se lanza una excepción (que se relanza).
 */
export const conTransaccion = async <T>(
  pool: pg.Pool,
  fn: (c: Consulta) => Promise<Resultado<T>>,
): Promise<Resultado<T>> => {
  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    const r = await fn(cliente);
    await cliente.query(r.ok ? 'commit' : 'rollback');
    return r;
  } catch (e) {
    await cliente.query('rollback');
    throw e;
  } finally {
    cliente.release();
  }
};
