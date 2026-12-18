import type { Fecha, HoraLocal } from '@cupos/compartido';

// Aritmética de horas locales sin zona horaria: se tratan como UTC para que
// ningún cambio de horario ni la zona del proceso alteren los cálculos.

const MS_POR_MINUTO = 60_000;
const MINUTOS_POR_DIA = 24 * 60;

export type Intervalo = { readonly inicio: HoraLocal; readonly fin: HoraLocal };

export const aMinutos = (h: HoraLocal): number => Date.parse(`${h}:00Z`) / MS_POR_MINUTO;

export const desdeMinutos = (m: number): HoraLocal => new Date(m * MS_POR_MINUTO).toISOString().slice(0, 16);

export const fechaDe = (h: HoraLocal): Fecha => h.slice(0, 10);

export const sumarDias = (f: Fecha, n: number): Fecha => fechaDe(desdeMinutos(aMinutos(`${f}T00:00`) + n * MINUTOS_POR_DIA));

export const diasEntre = (desde: Fecha, hasta: Fecha): number =>
  (aMinutos(`${hasta}T00:00`) - aMinutos(`${desde}T00:00`)) / MINUTOS_POR_DIA;

/** Intervalos semiabiertos [inicio, fin): uno que termina cuando el otro empieza no se solapa. */
export const seSolapan = (a: Intervalo, b: Intervalo): boolean =>
  aMinutos(a.inicio) < aMinutos(b.fin) && aMinutos(b.inicio) < aMinutos(a.fin);
