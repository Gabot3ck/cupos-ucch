import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import type { CupoResumen } from '@cupos/compartido';
import { diaCorto, diaLargo, fechaDe, hora } from '../../comun/fechas';
import { ESTADO_CUPO } from '../../comun/textos';

const porDia = (cupos: readonly CupoResumen[]): readonly (readonly [string, readonly CupoResumen[]])[] => [
  ...Map.groupBy(cupos, (c) => fechaDe(c.inicio)),
];

/** Cupos por día. En pantallas angostas es una fila que se desliza. */
export const ListaCupos = ({ cupos, elegido }: { cupos: readonly CupoResumen[]; elegido: string }) => {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // jsdom no implementa scrollIntoView.
    ref.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [elegido]);
  // relative: sin él, los textos ocultos de la lista ensanchan toda la página en el celular.
  return (
    <nav ref={ref} aria-label="Cupos liberados" className="relative flex overflow-x-auto rounded-lg bg-gris lg:block">
      {porDia(cupos).map(([dia, delDia]) => (
        <div key={dia} className="shrink-0">
          <p id={`dia-${dia}`} className="sticky left-0 w-fit px-4 pt-3 pb-1 text-sm font-semibold">
            {diaLargo(dia)}
          </p>
          <ul aria-labelledby={`dia-${dia}`} className="flex lg:block">
            {delDia.map((c) => (
              <li key={c.cupoId} className="shrink-0">
                <NavLink
                  to={`/cupos/${c.cupoId}`}
                  className="flex min-h-16 w-64 flex-col justify-center border-b-4 border-transparent px-4 py-2 -outline-offset-3 hover:bg-gris-2 aria-[current=page]:border-azul aria-[current=page]:bg-white lg:w-full lg:border-b-0 lg:border-l-4"
                >
                  <span className="font-semibold">
                    <span className="sr-only">{diaCorto(c.inicio)},</span>{' '}
                    {hora(c.inicio)}, {c.especialidad}
                  </span>
                  <span className="text-sm text-texto-2">
                    Box {c.box}. {ESTADO_CUPO[c.estado]}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
};
