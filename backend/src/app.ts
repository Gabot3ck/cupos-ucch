import express from 'express';
import swaggerUi from 'swagger-ui-express';
import type pg from 'pg';
import { z } from 'zod';
import type { Config } from './config.js';
import { crearRegistro, generarDocumento, type ContextoRutas } from './http/openapi.js';
import { manejadorErrores } from './http/errores.js';
import { cargarDemo } from './http/demo.js';
import { rutasSalud } from './modulos/salud/rutas.js';
import { rutasDemos } from './modulos/demos/rutas.js';
import { rutasReloj } from './modulos/reloj/rutas.js';
import { rutasCatalogos } from './modulos/catalogos/rutas.js';
import { rutasCitas } from './modulos/citas/rutas.js';
import { rutasCupos } from './modulos/cupos/rutas.js';
import { rutasOfertas } from './modulos/ofertas/rutas.js';
import { rutasPanel } from './modulos/panel/rutas.js';
import { rutasRecordatorios } from './modulos/recordatorios/rutas.js';

z.config(z.locales.es());

export type Dependencias = { readonly pool: pg.Pool; readonly config: Config };

export const crearApp = ({ pool, config }: Dependencias): express.Express => {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.confiarEnProxy ? 1 : false);
  app.use(express.json({ limit: '100kb' }));

  const router = express.Router();
  const registro = crearRegistro();
  const ctx: ContextoRutas = { router, registro, pool, cargarDemo: cargarDemo(pool) };
  rutasSalud(ctx);
  rutasDemos(ctx, config.limiteDemosPorHora);
  rutasReloj(ctx);
  rutasCatalogos(ctx);
  rutasCitas(ctx);
  rutasCupos(ctx);
  rutasOfertas(ctx);
  rutasPanel(ctx);
  rutasRecordatorios(ctx);

  const documento = generarDocumento(registro);
  app.get('/api/openapi.json', (_req, res) => {
    res.json(documento);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(documento, { customSiteTitle: 'Cupos que no se pierden — API' }));
  app.use(router);
  app.use('/api', (req, res) => {
    res.status(404).json({
      codigo: 'RUTA_NO_EXISTE',
      regla: 'ENTRADA',
      mensaje: `No existe ${req.method} ${req.originalUrl}. Revisa las rutas disponibles en /api/docs.`,
    });
  });
  app.use(manejadorErrores);
  return app;
};
