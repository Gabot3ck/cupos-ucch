import { Agenda, CambioEstado, CambioEstadoHecho, ConsultaAgenda, Llegada, LlegadaHecha, ParamId } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { cambiarEstado, registrarLlegada, verAgenda } from './servicio.js';

export const rutasCitas = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/agenda',
      resumen: 'Citas de un día, con riesgo de inasistencia y acciones permitidas (por defecto, el día de la hora simulada)',
      etiqueta: 'Citas',
      conDemo: true,
      query: ConsultaAgenda,
      respuesta: Agenda,
    },
    ({ demo, query }) => verAgenda(ctx.pool, demo!, query.fecha),
  );
  definirRuta(
    ctx,
    {
      metodo: 'post',
      ruta: '/api/citas/:id/estado',
      resumen: 'Cambiar el estado de una cita (R1). Cancelar con 60 minutos o más libera el cupo (R2)',
      etiqueta: 'Citas',
      conDemo: true,
      params: ParamId,
      cuerpo: CambioEstado,
      respuesta: CambioEstadoHecho,
      errores: [409],
    },
    ({ demo, params, cuerpo }) => cambiarEstado(ctx.pool, demo!, params.id, cuerpo),
  );
  definirRuta(
    ctx,
    {
      metodo: 'post',
      ruta: '/api/citas/:id/llegada',
      resumen: 'Registrar la llegada; si la cita no estaba confirmada, también la confirma',
      etiqueta: 'Citas',
      conDemo: true,
      params: ParamId,
      cuerpo: Llegada,
      respuesta: LlegadaHecha,
      errores: [409],
    },
    ({ demo, params, cuerpo }) => registrarLlegada(ctx.pool, demo!, params.id, cuerpo.secretariaId),
  );
};
