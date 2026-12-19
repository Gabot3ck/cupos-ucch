import { ConsultaAgenda, ListaRecordatorios } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { verRecordatorios } from './servicio.js';

export const rutasRecordatorios = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/recordatorios',
      resumen: 'A quién recordar primero su cita: en riesgo (R7), sin confirmar y más próxima',
      etiqueta: 'Recordatorios',
      conDemo: true,
      query: ConsultaAgenda,
      respuesta: ListaRecordatorios,
    },
    ({ demo, query }) => verRecordatorios(ctx.pool, demo!, query.fecha),
  );
};
