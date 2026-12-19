import { FiltroOfertas, ListaOfertas, NuevaOferta, NuevaRespuesta, OfertaCreada, ParamId, ParamOferta, RespuestaRegistrada } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { listarOfertas, ofrecer, responder } from './servicio.js';

export const rutasOfertas = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    {
      metodo: 'post',
      ruta: '/api/cupos/:id/ofertas',
      resumen: 'Ofrecer el cupo a la primera persona elegible (R3 a R5)',
      etiqueta: 'Ofertas',
      conDemo: true,
      params: ParamId,
      cuerpo: NuevaOferta,
      respuesta: OfertaCreada,
      estadoExito: 201,
      errores: [409],
    },
    ({ demo, params, cuerpo }) => ofrecer(ctx.pool, demo!, params.id, cuerpo),
  );
  definirRuta(
    ctx,
    {
      metodo: 'post',
      ruta: '/api/ofertas/:id/respuesta',
      resumen: 'Registrar la respuesta: aceptar crea la cita; rechazar o no contestar ofrece a la siguiente persona',
      etiqueta: 'Ofertas',
      conDemo: true,
      params: ParamOferta,
      cuerpo: NuevaRespuesta,
      respuesta: RespuestaRegistrada,
      errores: [409],
    },
    ({ demo, params, cuerpo }) => responder(ctx.pool, demo!, params.id, cuerpo),
  );
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/ofertas',
      resumen: 'Historial permanente de ofertas, de la más reciente a la más antigua',
      etiqueta: 'Ofertas',
      conDemo: true,
      query: FiltroOfertas,
      respuesta: ListaOfertas,
    },
    ({ demo, query }) => listarOfertas(ctx.pool, demo!, query),
  );
};
