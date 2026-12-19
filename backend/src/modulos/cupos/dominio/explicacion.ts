import type { Candidatos } from './candidatos.js';

/** Dice por qué el cupo corresponde a la primera persona, comparándola con la segunda. */
export const explicarPrimero = ({ elegibles }: Candidatos): string | null => {
  const [primero, segundo] = elegibles;
  if (primero === undefined) return null;
  if (segundo === undefined) return 'Es la única persona que cumple las condiciones para este cupo.';
  if (primero.prioridad !== segundo.prioridad) {
    return `Tiene prioridad ${primero.prioridad}; la siguiente tiene prioridad ${segundo.prioridad}.`;
  }
  if (primero.fechaIngreso !== segundo.fechaIngreso) {
    const dias = `${primero.diasEsperando} ${primero.diasEsperando === 1 ? 'día' : 'días'}`;
    return `Con la misma prioridad, es quien espera hace más tiempo (${dias}).`;
  }
  return 'Empata en prioridad y fecha de ingreso; se ordena por número de paciente.';
};
