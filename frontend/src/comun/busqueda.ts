import { useSearchParams } from 'react-router';
import type { Fecha } from '@cupos/compartido';
import { DIAS_AGENDA } from './fechas';

/** Valor de la dirección si es un día de la agenda. */
export const diaValido = (x: string | null): Fecha | undefined => (x && DIAS_AGENDA.includes(x) ? x : undefined);

/** Filtros en la dirección: se pueden compartir y sobreviven a una recarga. Un valor vacío quita el filtro. */
export const usarBusqueda = () => {
  const [busqueda, setBusqueda] = useSearchParams();
  const cambiar = (cambios: Readonly<Record<string, string>>) =>
    setBusqueda(
      (previa) => {
        const nueva = new URLSearchParams(previa);
        for (const [clave, valor] of Object.entries(cambios)) {
          if (valor) nueva.set(clave, valor);
          else nueva.delete(clave);
        }
        return nueva;
      },
      { replace: true },
    );
  return [busqueda, cambiar] as const;
};
