import type { HoraLocal } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';
import type { CitaActiva, EntradaLista } from './dominio/candidatos.js';

export type FilaCupo = {
  readonly cupoId: string;
  readonly inicio: HoraLocal;
  readonly fin: HoraLocal;
  readonly box: string;
  readonly profesionalId: string;
  readonly especialidadCodigo: number;
  readonly especialidad: string;
  readonly centroId: string;
  readonly liberadoEn: HoraLocal;
};

/** Cupos de la demo por hora de inicio; con `cupoId`, solo ese. */
export const leerCupos = async (c: Consulta, demoId: string, cupoId: string | null = null): Promise<readonly FilaCupo[]> =>
  (
    await c.query<FilaCupo>(
      `select k.cita_id as "cupoId", c.inicio, c.fin, c.box, c.profesional_id as "profesionalId",
         c.especialidad_codigo as "especialidadCodigo", e.nombre_corto as especialidad,
         c.centro_id as "centroId", k.liberado_sim as "liberadoEn"
       from cupos k
       join citas c on c.demo_id = k.demo_id and c.cita_id = k.cita_id
       join especialidades e on e.codigo = c.especialidad_codigo
       where k.demo_id = $1 and ($2::text is null or k.cita_id = $2)
       order by c.inicio, c.box, k.cita_id`,
      [demoId, cupoId],
    )
  ).rows;

/**
 * Para cada cupo nacido de una cita recuperada, quienes rechazaron o no contestaron esa
 * misma hora en los cupos anteriores de la cadena (cupo -> cita recuperada -> cupo...).
 */
export const ofrecidosEnCuposAnteriores = async (
  c: Consulta,
  demoId: string,
  cupoId: string | null = null,
): Promise<readonly { readonly cupoId: string; readonly pacienteId: string }[]> =>
  (
    await c.query<{ cupoId: string; pacienteId: string }>(
      `with recursive cadena (cupo_id, anterior) as (
         select k.cita_id, c.cupo_origen_id
         from cupos k join citas c on c.demo_id = k.demo_id and c.cita_id = k.cita_id
         where k.demo_id = $1 and c.cupo_origen_id is not null and ($2::text is null or k.cita_id = $2)
         union
         select x.cupo_id, c.cupo_origen_id
         from cadena x join citas c on c.demo_id = $1 and c.cita_id = x.anterior
         where c.cupo_origen_id is not null
       )
       select distinct x.cupo_id as "cupoId", o.paciente_id as "pacienteId"
       from cadena x
       join ofertas o on o.demo_id = $1 and o.cupo_id = x.anterior
       join respuestas_oferta r on r.demo_id = o.demo_id and r.oferta_id = o.id
       where r.respuesta in ('rechaza', 'no_contesta')`,
      [demoId, cupoId],
    )
  ).rows;

/** Ofertas que se rechazaron o no se contestaron, con la hora de su cupo. */
export const respuestasNegativas = async (
  c: Consulta,
  demoId: string,
): Promise<readonly { readonly cupoId: string; readonly pacienteId: string; readonly respuesta: 'rechaza' | 'no_contesta'; readonly inicio: HoraLocal }[]> =>
  (
    await c.query<{ cupoId: string; pacienteId: string; respuesta: 'rechaza' | 'no_contesta'; inicio: HoraLocal }>(
      `select o.cupo_id as "cupoId", o.paciente_id as "pacienteId", r.respuesta, c.inicio
       from ofertas o
       join respuestas_oferta r on r.demo_id = o.demo_id and r.oferta_id = o.id
       join citas c on c.demo_id = o.demo_id and c.cita_id = o.cupo_id
       where o.demo_id = $1 and r.respuesta in ('rechaza', 'no_contesta')`,
      [demoId],
    )
  ).rows;

/**
 * Bloquea el cupo hasta el fin de la transacción; false si no existe. Bloquea la
 * fila de su cita cancelada (una por cupo), porque la app no tiene permiso para
 * actualizar `cupos` y PostgreSQL lo exige para `for update`.
 */
export const bloquearCupo = async (c: Consulta, demoId: string, cupoId: string): Promise<boolean> =>
  ((
    await c.query(
      `select 1 from citas c
       where c.demo_id = $1 and c.cita_id = $2
         and exists (select 1 from cupos k where k.demo_id = c.demo_id and k.cita_id = c.cita_id)
       for update of c`,
      [demoId, cupoId],
    )
  ).rowCount ?? 0) > 0;

/** Bloquea a la persona en la lista de espera; false si no está o ya salió con una cita. */
export const bloquearPersona = async (c: Consulta, demoId: string, pacienteId: string): Promise<boolean> =>
  ((
    await c.query(
      'select 1 from lista_espera where demo_id = $1 and paciente_id = $2 and salio_con_cita is null for update',
      [demoId, pacienteId],
    )
  ).rowCount ?? 0) > 0;

/** Quienes siguen en espera de esas especialidades, en cualquier centro. */
export const listaEnEspera = async (
  c: Consulta,
  demoId: string,
  especialidades: readonly number[],
): Promise<readonly EntradaLista[]> =>
  (
    await c.query<EntradaLista>(
      `select paciente_id as "pacienteId", especialidad_codigo as "especialidadCodigo", prioridad,
         fecha_ingreso as "fechaIngreso", centro_id as "centroId"
       from lista_espera
       where demo_id = $1 and especialidad_codigo = any($2::int[]) and salio_con_cita is null`,
      [demoId, especialidades],
    )
  ).rows;

/** Citas no canceladas que tocan el rango [desde, hasta). */
export const citasActivasEntre = async (
  c: Consulta,
  demoId: string,
  desde: HoraLocal,
  hasta: HoraLocal,
): Promise<readonly CitaActiva[]> =>
  (
    await c.query<CitaActiva>(
      `select cita_id as "citaId", paciente_id as "pacienteId", inicio, fin
       from citas
       where demo_id = $1 and estado <> 'cancelada' and inicio < $3 and fin > $2`,
      [demoId, desde, hasta],
    )
  ).rows;
