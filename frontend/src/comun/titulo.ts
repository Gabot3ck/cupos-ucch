import { useEffect } from 'react';

export const NOMBRE = 'Cupos que no se pierden';

/** Título de la pestaña según la vista. */
export const usarTitulo = (vista: string): void => {
  useEffect(() => {
    document.title = `${vista} | ${NOMBRE}`;
  }, [vista]);
};
