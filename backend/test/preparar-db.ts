import { migrar } from '../src/db/migrar.js';
import { cargarSemilla } from '../src/db/semilla/cargar.js';
import { CARPETA_DATOS, CARPETA_MIGRACIONES, URL_PRUEBA_ADMIN } from './ayudantes.js';
import { crearPool } from '../src/db/pool.js';

/** globalSetup de Vitest: deja la base de pruebas vacía y migrada. */
export default async function prepararDb(): Promise<void> {
  const pool = crearPool(URL_PRUEBA_ADMIN);
  try {
    await pool.query('drop schema public cascade; create schema public;');
    await migrar(pool, CARPETA_MIGRACIONES);
    await cargarSemilla(pool, CARPETA_DATOS);
  } finally {
    await pool.end();
  }
}
