import { ConsultaPanel, Panel } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { verPanel } from './servicio.js';

export const rutasPanel = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/panel',
      resumen: 'Cupos liberados, recuperados y perdidos, con sus motivos, por fecha de la cita',
      etiqueta: 'Panel',
      conDemo: true,
      query: ConsultaPanel,
      respuesta: Panel,
    },
    ({ demo, query }) => verPanel(ctx.pool, demo!, query),
  );
};
