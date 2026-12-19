import type { HoraLocal } from '@cupos/compartido';
import { aMinutos } from '../../../dominio/tiempo.js';

export type HoraBox = { readonly box: string; readonly inicio: HoraLocal };

export type Indicadores = {
  readonly liberados: number;
  readonly recuperados: number;
  readonly enCurso: number;
  readonly perdidos: number;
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
  readonly ahora: HoraLocal;
}): Indicadores => {
  const horas = [...new Map(e.horasLiberadas.map((h) => [clave(h), h])).values()];
  const ocupadas = new Set(e.citasNuevasActivas.map(clave));
  const sinRecuperar = horas.filter((h) => !ocupadas.has(clave(h)));

  const liberados = horas.length;
  const recuperados = liberados - sinRecuperar.length;
  const enCurso = sinRecuperar.filter((h) => aMinutos(e.ahora) < aMinutos(h.inicio)).length;
  return {
    liberados,
    recuperados,
    enCurso,
    perdidos: sinRecuperar.length - enCurso,
    recuperacion: liberados === 0 ? null : Math.round((recuperados / liberados) * 10_000) / 10_000,
  };
};
