import type { Fecha, MotivoRegistrado } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';
import type { HoraBox } from './dominio/indicadores.js';

// Todo se filtra por la fecha de la cita (no la de liberación), con ambos días incluidos.

export type Rango = { readonly desde: Fecha; readonly hasta: Fecha };

export const horasLiberadas = async (c: Consulta, demoId: string, r: Rango): Promise<readonly HoraBox[]> =>
  (
    await c.query<HoraBox>(
      `select c.box, c.inicio
       from cupos k join citas c on c.demo_id = k.demo_id and c.cita_id = k.cita_id
       where k.demo_id = $1 and c.inicio >= $2::date and c.inicio < $3::date + 1`,
      [demoId, r.desde, r.hasta],
    )
  ).rows;

export const citasNuevasActivas = async (c: Consulta, demoId: string, r: Rango): Promise<readonly HoraBox[]> =>
  (
    await c.query<HoraBox>(
      `select box, inicio from citas
       where demo_id = $1 and cupo_origen_id is not null and estado <> 'cancelada'
         and inicio >= $2::date and inicio < $3::date + 1`,
      [demoId, r.desde, r.hasta],
    )
  ).rows;

export const contarInasistencias = async (c: Consulta, demoId: string, r: Rango): Promise<number> =>
  (
    await c.query<{ n: number }>(
      `select count(*)::int as n from citas
       where demo_id = $1 and estado = 'no_asistio' and inicio >= $2::date and inicio < $3::date + 1`,
      [demoId, r.desde, r.hasta],
    )
  ).rows[0]!.n;

/** Horas de las citas canceladas sin margen: no liberaron cupo (R2). */
export const horasCanceladasTarde = async (c: Consulta, demoId: string, r: Rango): Promise<readonly HoraBox[]> =>
  (
    await c.query<HoraBox>(
      `select c.box, c.inicio
       from cambios_estado x join citas c on c.demo_id = x.demo_id and c.cita_id = x.cita_id
       where x.demo_id = $1 and x.a = 'cancelada' and c.inicio >= $2::date and c.inicio < $3::date + 1
         and not exists (select 1 from cupos k where k.demo_id = x.demo_id and k.cita_id = x.cita_id)`,
      [demoId, r.desde, r.hasta],
    )
  ).rows;

/** Cancelaciones registradas, por motivo. Los motivos anteriores al 21-12 (migración 003) cuentan como «otro». */
export const cancelacionesPorMotivo = async (
  c: Consulta,
  demoId: string,
  r: Rango,
): Promise<readonly { readonly motivo: MotivoRegistrado; readonly total: number }[]> =>
  (
    await c.query<{ motivo: MotivoRegistrado; total: number }>(
      `select case when x.motivo in ('aviso_paciente', 'salud', 'transporte') then 'otro' else x.motivo end as motivo,
         count(*)::int as total
       from cambios_estado x join citas c on c.demo_id = x.demo_id and c.cita_id = x.cita_id
       where x.demo_id = $1 and x.a = 'cancelada' and c.inicio >= $2::date and c.inicio < $3::date + 1
       group by 1`,
      [demoId, r.desde, r.hasta],
    )
  ).rows;
