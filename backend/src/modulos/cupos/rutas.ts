import { CandidatosCupo, ListaCupos, ParamId } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { listarCupos, verCandidatos } from './servicio.js';

export const rutasCupos = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/cupos',
      resumen: 'Cupos liberados con su estado, del más próximo al más lejano',
      etiqueta: 'Cupos',
      conDemo: true,
      respuesta: ListaCupos,
    },
    ({ demo }) => listarCupos(ctx.pool, demo!),
  );
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/cupos/:id/candidatos',
      resumen: 'A quién ofrecer el cupo, en orden (R3), y a quién no corresponde y por qué (R4)',
      etiqueta: 'Cupos',
      conDemo: true,
      params: ParamId,
      respuesta: CandidatosCupo,
    },
    ({ demo, params }) => verCandidatos(ctx.pool, demo!, params.id),
  );
};
