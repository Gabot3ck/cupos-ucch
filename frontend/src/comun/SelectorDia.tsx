import type { Fecha } from '@cupos/compartido';
import { DIAS_AGENDA, diaCorto, diaLargo } from './fechas';

/** Botones con los días de la agenda. */
export const SelectorDia = ({ fecha, alElegir }: { fecha: Fecha; alElegir: (fecha: Fecha) => void }) => (
  <div role="group" aria-label="Día" className="flex flex-wrap gap-2">
    {DIAS_AGENDA.map((dia) => (
      <button
        key={dia}
        type="button"
        aria-pressed={dia === fecha}
        aria-label={diaLargo(dia)}
        onClick={() => alElegir(dia)}
        className="min-h-11 rounded-full border border-azul px-4 font-medium hover:bg-halo aria-pressed:border-morado aria-pressed:bg-morado aria-pressed:text-white"
      >
        {diaCorto(dia)}
      </button>
    ))}
  </div>
);
