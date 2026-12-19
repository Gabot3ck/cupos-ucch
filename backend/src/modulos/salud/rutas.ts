import { z } from 'zod';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { exito, fallo } from '../../dominio/resultado.js';

const Salud = z.object({ estado: z.literal('ok'), base: z.literal('ok') });

export const rutasSalud = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    { metodo: 'get', ruta: '/api/salud', resumen: 'Estado del servicio y de la base', etiqueta: 'Servicio', conDemo: false, respuesta: Salud, errores: [503] },
    async () => {
      try {
        await ctx.pool.query('select 1');
        return exito({ estado: 'ok' as const, base: 'ok' as const });
      } catch {
        return fallo({
          codigo: 'BASE_NO_DISPONIBLE',
          regla: 'SALUD',
          mensaje: 'La base de datos no responde. Intenta de nuevo en unos segundos.',
          http: 503,
        });
      }
    },
  );
};
