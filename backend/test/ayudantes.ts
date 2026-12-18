import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { crearPool } from '../src/db/pool.js';

export const URL_PRUEBA_APP =
  process.env.DB_TEST_URL ?? 'postgres://cupos_app:solo_desarrollo_app@127.0.0.1:15432/cupos_test';
export const URL_PRUEBA_ADMIN =
  process.env.DB_TEST_URL_ADMIN ?? 'postgres://cupos_admin:solo_desarrollo@127.0.0.1:15432/cupos_test';

export const CARPETA_MIGRACIONES = fileURLToPath(new URL('../sql/migraciones', import.meta.url));
export const CARPETA_DATOS = fileURLToPath(new URL('../../datos', import.meta.url));

let app: pg.Pool | undefined;
let admin: pg.Pool | undefined;

/** Pool con el rol de la aplicación (permisos mínimos). */
export const poolPrueba = (): pg.Pool => (app ??= crearPool(URL_PRUEBA_APP));
/** Pool con el dueño de las tablas, solo para preparar y para probar garantías. */
export const poolAdminPrueba = (): pg.Pool => (admin ??= crearPool(URL_PRUEBA_ADMIN));
