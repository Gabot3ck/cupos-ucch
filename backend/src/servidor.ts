import { leerConfig } from './config.js';
import { crearPool } from './db/pool.js';
import { crearApp } from './app.js';

const config = leerConfig(process.env);
const pool = crearPool(config.databaseUrl);
const servidor = crearApp({ pool, config }).listen(config.puerto, () => {
  console.log(`API escuchando en el puerto ${config.puerto} · documentación en /api/docs`);
});

const cerrar = (senal: string) => {
  console.log(`${senal} recibido: cerrando`);
  servidor.close(() => {
    void pool.end().then(() => process.exit(0));
  });
};
process.on('SIGTERM', () => cerrar('SIGTERM'));
process.on('SIGINT', () => cerrar('SIGINT'));
