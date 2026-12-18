import type { Catalogos } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';
import { exito, fallo, type Resultado } from '../../dominio/resultado.js';

export const leerCatalogos = async (c: Consulta): Promise<Catalogos> => {
  const [centros, secretarias, especialidades, profesionales] = await Promise.all([
    c.query(
      `select id, nombre, codigo_deis as "codigoDeis", region_nombre as region, comuna_nombre as comuna from centros order by id`,
    ),
    c.query('select id, nombre from secretarias order by id'),
    c.query(
      `select codigo, nombre_oficial as "nombreOficial", nombre_corto as "nombreCorto" from especialidades order by codigo`,
    ),
    c.query(
      `select distinct profesional_id as id, especialidad_codigo as "especialidadCodigo", box
       from original_citas order by profesional_id`,
    ),
  ]);
  return {
    centros: centros.rows,
    secretarias: secretarias.rows,
    especialidades: especialidades.rows,
    profesionales: profesionales.rows,
    boxes: [...new Set(profesionales.rows.map((p: { box: string }) => p.box))].sort(),
  };
};

export const existeSecretaria = async (c: Consulta, id: string): Promise<boolean> =>
  ((await c.query('select 1 from secretarias where id = $1', [id])).rowCount ?? 0) > 0;

/** Las escrituras exigen una secretaria de la lista; si no existe, informa las válidas. */
export const validarSecretaria = async (c: Consulta, id: string): Promise<Resultado<string>> => {
  if (await existeSecretaria(c, id)) return exito(id);
  const validas = (await c.query<{ id: string }>('select id from secretarias order by id')).rows.map((f) => f.id);
  return fallo({
    codigo: 'SECRETARIA_NO_EXISTE',
    regla: 'ENTRADA',
    mensaje: `La secretaria ${id} no existe. Elige una de: ${validas.join(', ')}.`,
    http: 400,
  });
};
