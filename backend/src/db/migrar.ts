import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type pg from 'pg';

/**
 * Aplica, en orden y cada uno en su transacción, los archivos NNN_*.sql de la
 * carpeta que aún no están en la tabla `migraciones`. Devuelve los aplicados.
 */
export const migrar = async (pool: pg.Pool, carpeta: string): Promise<string[]> => {
  await pool.query(
    'create table if not exists migraciones (nombre text primary key, aplicada timestamptz not null default now())',
  );
  const archivos = (await readdir(carpeta)).filter((a) => /^\d{3}_.+\.sql$/.test(a)).sort();
  const hechas = new Set(
    (await pool.query<{ nombre: string }>('select nombre from migraciones')).rows.map((f) => f.nombre),
  );
  const aplicadas: string[] = [];
  for (const archivo of archivos.filter((a) => !hechas.has(a))) {
    const sql = await readFile(join(carpeta, archivo), 'utf8');
    const cliente = await pool.connect();
    try {
      await cliente.query('begin');
      await cliente.query(sql);
      await cliente.query('insert into migraciones (nombre) values ($1)', [archivo]);
      await cliente.query('commit');
      aplicadas.push(archivo);
    } catch (e) {
      await cliente.query('rollback');
      throw new Error(`Falló la migración ${archivo}: ${(e as Error).message}`, { cause: e });
    } finally {
      cliente.release();
    }
  }
  return aplicadas;
};
