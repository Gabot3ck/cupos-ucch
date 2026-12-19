import type { HoraLocal } from '@cupos/compartido';
import { aMinutos } from '../../../dominio/tiempo.js';

export type HoraBox = { readonly box: string; readonly inicio: HoraLocal };

export type Indicadores = {
  readonly liberados: number;
  readonly recuperados: number;
  readonly enCurso: number;
  readonly perdidos: number;
  /** Horas perdidas sin una cancelación tardía: así cada hora perdida tiene un solo motivo. */
  readonly vencidosSinRecuperar: number;
  /** Recuperados sobre liberados, con 4 decimales; null si no hay liberados. */
  readonly recuperacion: number | null;
};

const clave = (h: HoraBox): string => `${h.box}|${h.inicio}`;

/** Cuenta horas de box: si la misma hora se liberó dos veces, cuenta una. */
export const calcularIndicadores = (e: {
  /** Una por cupo; puede repetir. */
  readonly horasLiberadas: readonly HoraBox[];
  /** Citas no canceladas que nacieron de un cupo. */
  readonly citasNuevasActivas: readonly HoraBox[];
  /** Citas canceladas sin margen para liberar cupo (R2). */
  readonly canceladasTarde: readonly HoraBox[];
  readonly ahora: HoraLocal;
}): Indicadores => {
  const horas = [...new Map(e.horasLiberadas.map((h) => [clave(h), h])).values()];
  const ocupadas = new Set(e.citasNuevasActivas.map(clave));
  const sinRecuperar = horas.filter((h) => !ocupadas.has(clave(h)));

  const liberados = horas.length;
  const recuperados = liberados - sinRecuperar.length;
  const perdidas = sinRecuperar.filter((h) => aMinutos(e.ahora) >= aMinutos(h.inicio));
  const tardias = new Set(e.canceladasTarde.map(clave));
  return {
    liberados,
    recuperados,
    enCurso: sinRecuperar.length - perdidas.length,
    perdidos: perdidas.length,
    vencidosSinRecuperar: perdidas.filter((h) => !tardias.has(clave(h))).length,
    recuperacion: liberados === 0 ? null : Math.round((recuperados / liberados) * 10_000) / 10_000,
  };
};
