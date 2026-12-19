import { CambioReloj, Reloj } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { exito } from '../../dominio/resultado.js';
import { adelantarReloj, verReloj } from './servicio.js';

export const rutasReloj = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    { metodo: 'get', ruta: '/api/reloj', resumen: 'Leer la hora simulada de la demo', etiqueta: 'Reloj', conDemo: true, respuesta: Reloj },
    async ({ demo }) => exito(verReloj(demo!.ahora)),
  );
  definirRuta(
    ctx,
    {
      metodo: 'put',
      ruta: '/api/reloj',
      resumen: 'Adelantar la hora simulada (solo hacia adelante, hasta el 18-12 18:00)',
      etiqueta: 'Reloj',
      conDemo: true,
      cuerpo: CambioReloj,
      respuesta: Reloj,
      errores: [409],
    },
    ({ demo, cuerpo }) => adelantarReloj(ctx.pool, demo!.id, cuerpo.ahora),
  );
};
