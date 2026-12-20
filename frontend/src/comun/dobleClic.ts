import { useRef, type MouseEvent } from 'react';

const DOBLE_CLIC_MS = 600;
const MISMO_LUGAR_PX = 12;

/**
 * Detiene el segundo clic de un doble clic. Al guardar, otra acción puede ocupar el lugar
 * del botón (otra oferta, otra cita), y ese clic registraría algo que nadie quiso y que no
 * se puede deshacer. El teclado y los lectores de pantalla no envían posición: no se detienen.
 */
export const usarSinDobleClic = () => {
  const anterior = useRef({ momento: -Infinity, x: 0, y: 0 });
  return (e: MouseEvent) => {
    const { clientX: x, clientY: y, timeStamp: momento } = e;
    if ((x === 0 && y === 0) || !(e.target instanceof Element && e.target.closest('button'))) return;
    const previo = anterior.current;
    if (momento - previo.momento < DOBLE_CLIC_MS && Math.hypot(x - previo.x, y - previo.y) < MISMO_LUGAR_PX) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    anterior.current = { momento, x, y };
  };
};
