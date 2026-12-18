import { fileURLToPath } from 'node:url';
import { leerConfig } from '../config.js';
import { crearPool } from '../db/pool.js';
import { migrar } from '../db/migrar.js';

/** Migra la base con el rol dueño. Se ejecuta al iniciar el contenedor de la API. */
const config = leerConfig(process.env);
const pool = crearPool(config.databaseUrlAdmin);
try {
  const carpeta = fileURLToPath(new URL('../../sql/migraciones', import.meta.url));
  const aplicadas = await migrar(pool, carpeta);
  console.log(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(', ')}` : 'Base al día');
} finally {
  await pool.end();
}
