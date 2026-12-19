import { useSyncExternalStore } from 'react';

// Se dibuja una sola versión de la agenda: ocultar la otra con CSS duplicaría 50 citas.
const ANCHA = '(min-width: 1280px)';
const consulta = () => (typeof matchMedia === 'function' ? matchMedia(ANCHA) : null);
const suscribir = (avisar: () => void) => {
  const q = consulta();
  q?.addEventListener('change', avisar);
  return () => q?.removeEventListener('change', avisar);
};

/** true si cabe la grilla de boxes. */
export const usarPantallaAncha = (): boolean => useSyncExternalStore(suscribir, () => consulta()?.matches ?? false);
