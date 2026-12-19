import type { HoraLocal } from '@cupos/compartido';

export type ItemRecordatorio = {
  readonly citaId: string;
  readonly inicio: HoraLocal;
  readonly estado: 'agendada' | 'confirmada';
  readonly inasistencias90: number;
  readonly enRiesgo: boolean;
};

const compararTexto = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A quién recordar primero: en riesgo, más inasistencias, sin confirmar y la hora más próxima. */
export const ordenarRecordatorios = <T extends ItemRecordatorio>(items: readonly T[]): readonly T[] =>
  [...items].sort(
    (a, b) =>
      Number(b.enRiesgo) - Number(a.enRiesgo) ||
      b.inasistencias90 - a.inasistencias90 ||
      Number(a.estado === 'confirmada') - Number(b.estado === 'confirmada') ||
      compararTexto(a.inicio, b.inicio) ||
      compararTexto(a.citaId, b.citaId),
  );

/** Explica por qué conviene recordar la cita. */
export const motivoRecordatorio = (i: ItemRecordatorio): string => {
  const partes: string[] = [];
  if (i.enRiesgo) partes.push(`Riesgo de inasistencia: ${i.inasistencias90} en 90 días`);
  else if (i.inasistencias90 === 1) partes.push('1 inasistencia en 90 días');
  if (i.estado === 'agendada') partes.push('Aún no confirma');
  return partes.length === 0 ? 'Confirmada, sin inasistencias recientes' : partes.join(' · ');
};
