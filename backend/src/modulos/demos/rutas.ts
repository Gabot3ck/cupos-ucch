import { rateLimit } from 'express-rate-limit';
import { DemoCreada } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { crearDemo } from './servicio.js';

const UNA_HORA_MS = 60 * 60 * 1000;

export const rutasDemos = (ctx: ContextoRutas, limiteDemosPorHora: number): void => {
  // Límite holgado por IP: el jurado puede compartir la red de la clínica.
  ctx.router.post(
    '/api/demos',
    rateLimit({
      windowMs: UNA_HORA_MS,
      limit: limiteDemosPorHora,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          codigo: 'DEMASIADAS_DEMOS',
          regla: 'DEMO',
          mensaje: 'Se crearon muchas demos desde esta red. Espera un momento o abre el enlace de "Compartir esta demo".',
        });
      },
    }),
  );
  definirRuta(
    ctx,
    {
      metodo: 'post',
      ruta: '/api/demos',
      resumen: 'Crear una demo con los datos originales',
      etiqueta: 'Demos',
      conDemo: false,
      respuesta: DemoCreada,
      estadoExito: 201,
      errores: [429],
    },
    () => crearDemo(ctx.pool),
  );
};
