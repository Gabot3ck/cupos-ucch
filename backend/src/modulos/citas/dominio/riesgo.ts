import type { Fecha, HoraLocal } from '@cupos/compartido';
import { fechaDe, sumarDias } from '../../../dominio/tiempo.js';

const DIAS_DE_RIESGO = 90;
const INASISTENCIAS_PARA_RIESGO = 2;

export type Riesgo = { readonly inasistencias90: number; readonly enRiesgo: boolean };

/** R7: en riesgo con 2 o más inasistencias en los últimos 90 días, contando hoy y el día 90. */
export const evaluarRiesgo = (fechasNoAsistio: readonly Fecha[], ahora: HoraLocal): Riesgo => {
  const hasta = fechaDe(ahora);
  const desde = sumarDias(hasta, -DIAS_DE_RIESGO);
  // "YYYY-MM-DD" se ordena igual como texto que como fecha.
  const inasistencias90 = fechasNoAsistio.filter((f) => f >= desde && f <= hasta).length;
  return { inasistencias90, enRiesgo: inasistencias90 >= INASISTENCIAS_PARA_RIESGO };
};
