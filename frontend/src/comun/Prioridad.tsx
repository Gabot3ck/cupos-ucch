import type { Prioridad as Nivel } from '@cupos/compartido';

const ESTILOS: Record<Nivel, string> = { Alta: 'bg-morado text-white', Media: 'bg-lila text-violeta', Baja: 'bg-gris-2 text-texto' };

export const Prioridad = ({ nivel }: { nivel: Nivel }) => (
  <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${ESTILOS[nivel]}`}>{nivel}</span>
);
