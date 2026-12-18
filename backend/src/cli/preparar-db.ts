import { fileURLToPath } from 'node:url';
import { leerConfig } from '../config.js';
import { crearPool } from '../db/pool.js';
import { migrar } from '../db/migrar.js';
import { cargarSemilla } from '../db/semilla/cargar.js';

/** Migra la base y carga los datos originales con el rol dueño. Se ejecuta al iniciar el contenedor de la API. */
const config = leerConfig(process.env);
const pool = crearPool(config.databaseUrlAdmin);
try {
  const carpeta = fileURLToPath(new URL('../../sql/migraciones', import.meta.url));
  const aplicadas = await migrar(pool, carpeta);
  console.log(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(', ')}` : 'Migraciones al día');
  const semilla = await cargarSemilla(pool, config.datosDir);
  console.log(semilla === 'cargada' ? 'Datos originales cargados' : 'Datos originales ya estaban cargados');
} finally {
  await pool.end();
}
