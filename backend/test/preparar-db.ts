import { migrar } from '../src/db/migrar.js';
import { CARPETA_MIGRACIONES, URL_PRUEBA_ADMIN } from './ayudantes.js';
import { crearPool } from '../src/db/pool.js';

/** globalSetup de Vitest: deja la base de pruebas vacía y migrada. */
export default async function prepararDb(): Promise<void> {
  const pool = crearPool(URL_PRUEBA_ADMIN);
  try {
    await pool.query('drop schema public cascade; create schema public;');
    await migrar(pool, CARPETA_MIGRACIONES);
  } finally {
    await pool.end();
  }
}
