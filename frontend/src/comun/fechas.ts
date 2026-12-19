import type { Fecha, HoraLocal } from '@cupos/compartido';

// Las horas son locales de Chile y sin zona: se muestran recortando el texto, y el
// día de la semana se calcula en UTC para que no dependa de la zona del navegador.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const;

/** Días que cubre la agenda del challenge. */
export const DIAS_AGENDA: readonly Fecha[] = ['2026-12-16', '2026-12-17', '2026-12-18'];

export const fechaDe = (h: HoraLocal | Fecha): Fecha => h.slice(0, 10);
export const hora = (h: HoraLocal): string => h.slice(11, 16);

const diaSemana = (f: Fecha): string => DIAS[new Date(`${f}T00:00:00Z`).getUTCDay()]!;

/** "jue 17-12" */
export const diaCorto = (h: HoraLocal | Fecha): string => {
  const f = fechaDe(h);
  return `${diaSemana(f).slice(0, 3)} ${f.slice(8)}-${f.slice(5, 7)}`;
};
/** "jueves 17 de diciembre" */
export const diaLargo = (h: HoraLocal | Fecha): string => {
  const f = fechaDe(h);
  return `${diaSemana(f)} ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]!}`;
};

/** "28-11" */
export const diaMes = (f: Fecha): string => `${f.slice(8, 10)}-${f.slice(5, 7)}`;

/** Días completos entre dos fechas. */
export const diasEntre = (desde: Fecha, hasta: Fecha): number => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

/** Suma minutos a una hora local, sin zonas ni cambios de horario. */
export const sumarMinutos = (h: HoraLocal, minutos: number): HoraLocal =>
  new Date(Date.parse(`${h}:00Z`) + minutos * 60_000).toISOString().slice(0, 16);
