import type pg from 'pg';
import type { Fecha, ListaRecordatorios } from '@cupos/compartido';
import { exito, type Resultado } from '../../dominio/resultado.js';
import { aMinutos, fechaDe } from '../../dominio/tiempo.js';
import type { DemoActual } from '../../http/openapi.js';
import { citasDelDia, fechasNoAsistio } from '../citas/datos.js';
import { evaluarRiesgo } from '../citas/dominio/riesgo.js';
import { motivoRecordatorio, ordenarRecordatorios } from './dominio/orden.js';

/** Citas del día que aún no empiezan y siguen en pie, ordenadas por a quién conviene recordar primero. */
export const verRecordatorios = async (
  pool: pg.Pool,
  demo: DemoActual,
  fecha: Fecha = fechaDe(demo.ahora),
): Promise<Resultado<ListaRecordatorios>> => {
  const pendientes = (await citasDelDia(pool, demo.id, fecha)).flatMap((c) =>
    (c.estado === 'agendada' || c.estado === 'confirmada') && aMinutos(c.inicio) >= aMinutos(demo.ahora)
      ? [{ ...c, estado: c.estado }]
      : [],
  );
  const inasistencias = await fechasNoAsistio(pool, demo.id, [...new Set(pendientes.map((c) => c.pacienteId))]);
  const items = pendientes.map((c) => ({
    citaId: c.citaId,
    inicio: c.inicio,
    estado: c.estado,
    ...evaluarRiesgo(inasistencias.get(c.pacienteId) ?? [], demo.ahora),
    pacienteId: c.pacienteId,
    profesionalId: c.profesionalId,
    box: c.box,
    especialidad: c.especialidad,
  }));
  return exito({ fecha, recordatorios: ordenarRecordatorios(items).map((i) => ({ ...i, motivo: motivoRecordatorio(i) })) });
};
