import { Catalogos } from '@cupos/compartido';
import { definirRuta, type ContextoRutas } from '../../http/openapi.js';
import { exito } from '../../dominio/resultado.js';
import { leerCatalogos } from './datos.js';

export const rutasCatalogos = (ctx: ContextoRutas): void => {
  definirRuta(
    ctx,
    {
      metodo: 'get',
      ruta: '/api/catalogos',
      resumen: 'Secretarias, centros, especialidades (códigos N°231), profesionales y boxes',
      etiqueta: 'Catálogos',
      conDemo: false,
      respuesta: Catalogos,
    },
    async () => exito(await leerCatalogos(ctx.pool)),
  );
};
