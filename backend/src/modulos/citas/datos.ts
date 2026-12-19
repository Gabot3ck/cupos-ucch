import type { EstadoCita, Fecha, HoraLocal, MotivoCancelacion } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';

export type FilaCita = {
  readonly citaId: string;
  readonly inicio: HoraLocal;
  readonly fin: HoraLocal;
  readonly profesionalId: string;
  readonly box: string;
  readonly especialidadCodigo: number;
  readonly especialidad: string;
  readonly tipoConsultaCodigo: number;
  readonly pacienteId: string;
  readonly estado: EstadoCita;
  readonly cupoOrigenId: string | null;
};

const SELECT_CITA = `
  select c.cita_id as "citaId", c.inicio, c.fin, c.profesional_id as "profesionalId", c.box,
    c.especialidad_codigo as "especialidadCodigo", e.nombre_corto as especialidad,
    c.tipo_consulta_codigo as "tipoConsultaCodigo", c.paciente_id as "pacienteId", c.estado,
    c.cupo_origen_id as "cupoOrigenId"
  from citas c join especialidades e on e.codigo = c.especialidad_codigo`;

export const citasDelDia = async (c: Consulta, demoId: string, fecha: Fecha): Promise<readonly FilaCita[]> =>
  (
    await c.query<FilaCita>(
      `${SELECT_CITA}
       where c.demo_id = $1 and c.inicio >= $2::date and c.inicio < $2::date + 1
       order by c.inicio, c.box, c.cita_id`,
      [demoId, fecha],
    )
  ).rows;

/** Lee la cita y bloquea su fila hasta el fin de la transacción. */
export const bloquearCita = async (c: Consulta, demoId: string, citaId: string): Promise<FilaCita | undefined> =>
  (await c.query<FilaCita>(`${SELECT_CITA} where c.demo_id = $1 and c.cita_id = $2 for update of c`, [demoId, citaId])).rows[0];

/** R7: fechas de inasistencia por paciente, del historial y de la agenda de la demo. */
export const fechasNoAsistio = async (
  c: Consulta,
  demoId: string,
  pacientes: readonly string[],
): Promise<Map<string, Fecha[]>> => {
  const { rows } = await c.query<{ pacienteId: string; fechas: Fecha[] }>(
    `select paciente_id as "pacienteId", array_agg(fecha::text order by fecha) as fechas
     from (
       select paciente_id, fecha from historial_asistencia
       where estado_final = 'no_asistio' and paciente_id = any($2::text[])
       union all
       select paciente_id, inicio::date from citas
       where demo_id = $1 and estado = 'no_asistio' and paciente_id = any($2::text[])
     ) as inasistencias
     group by paciente_id`,
    [demoId, pacientes],
  );
  return new Map(rows.map((f) => [f.pacienteId, f.fechas]));
};

export type Transicion = {
  /** null cuando la cita nace con este estado. */
  readonly de: EstadoCita | null;
  readonly a: EstadoCita;
  readonly motivo: MotivoCancelacion | null;
  readonly secretariaId: string;
  readonly enSim: HoraLocal;
};

/** Agrega un cambio de estado al registro permanente. */
export const insertarCambioEstado = async (c: Consulta, demoId: string, citaId: string, t: Transicion): Promise<void> => {
  await c.query(
    `insert into cambios_estado (demo_id, cita_id, de, a, motivo, secretaria_id, en_sim)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [demoId, citaId, t.de, t.a, t.motivo, t.secretariaId, t.enSim],
  );
};

/** Cambia el estado de la cita y lo deja en el registro permanente. */
export const registrarTransicion = async (c: Consulta, demoId: string, citaId: string, t: Transicion): Promise<void> => {
  await c.query('update citas set estado = $3 where demo_id = $1 and cita_id = $2', [demoId, citaId, t.a]);
  await insertarCambioEstado(c, demoId, citaId, t);
};

export const insertarCupo = async (c: Consulta, demoId: string, citaId: string, liberadoEn: HoraLocal): Promise<void> => {
  await c.query('insert into cupos (demo_id, cita_id, liberado_sim) values ($1, $2, $3)', [demoId, citaId, liberadoEn]);
};
