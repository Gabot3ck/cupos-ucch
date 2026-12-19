import type { HoraLocal } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';

export const insertarDemo = async (c: Consulta, ahora: HoraLocal): Promise<string> =>
  (await c.query<{ id: string }>('insert into demos (ahora_sim) values ($1) returning id', [ahora])).rows[0]!.id;

/** Copia la agenda y la lista de espera originales a la demo. */
export const copiarOriginales = async (c: Consulta, demoId: string): Promise<void> => {
  await c.query(
    `insert into citas (demo_id, cita_id, inicio, duracion_min, profesional_id, box, especialidad_codigo,
       tipo_consulta_codigo, paciente_id, tipo_identificador, estado, centro_id)
     select $1, cita_id, inicio, duracion_min, profesional_id, box, especialidad_codigo,
       tipo_consulta_codigo, paciente_id, tipo_identificador, estado, centro_id
     from original_citas`,
    [demoId],
  );
  await c.query(
    `insert into lista_espera (demo_id, paciente_id, tipo_identificador, especialidad_codigo, prioridad, fecha_ingreso, centro_id)
     select $1, paciente_id, tipo_identificador, especialidad_codigo, prioridad, fecha_ingreso, centro_id
     from original_lista_espera`,
    [demoId],
  );
};

export const canceladasOriginales = async (c: Consulta): Promise<{ citaId: string; inicio: HoraLocal }[]> =>
  (
    await c.query<{ citaId: string; inicio: HoraLocal }>(
      `select cita_id as "citaId", inicio from original_citas where estado = 'cancelada' order by cita_id`,
    )
  ).rows;

/** Registra un cupo liberado y la cancelación que lo originó, sin secretaria (carga inicial). */
export const registrarCupoInicial = async (c: Consulta, demoId: string, citaId: string, ahora: HoraLocal): Promise<void> => {
  await c.query(
    `insert into cambios_estado (demo_id, cita_id, de, a, motivo, secretaria_id, en_sim)
     values ($1, $2, null, 'cancelada', 'sin_informacion', null, $3)`,
    [demoId, citaId, ahora],
  );
  await c.query('insert into cupos (demo_id, cita_id, liberado_sim) values ($1, $2, $3)', [demoId, citaId, ahora]);
};
