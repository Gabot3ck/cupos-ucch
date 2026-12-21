import type { ReactNode } from 'react';
import type { CitaAgenda } from '@cupos/compartido';
import { hora } from '../../comun/fechas';

type Props = {
  readonly citas: readonly CitaAgenda[];
  readonly tarjeta: (cita: CitaAgenda, conBox: boolean) => ReactNode;
  /** Boxes del día sin filtros: con un filtro, cada columna conserva el ancho que tenía. */
  readonly columnas?: number;
};

// Deben coincidir con w-14 de la columna Hora y border-spacing-x-1 de la tabla.
const HORA = '3.5rem';
const SEPARACION_PX = 4;

/** Ancho de una tabla con `n` de las `total` columnas de box, todas del mismo ancho. */
const anchoTabla = (n: number, total: number): string =>
  n >= total
    ? '100%'
    : `calc(${HORA} + ${n} * (100% - ${HORA} - ${SEPARACION_PX * (total + 2)}px) / ${total} + ${SEPARACION_PX * (n + 2)}px)`;

const porHora = (citas: readonly CitaAgenda[]) => [...Map.groupBy(citas, (c) => hora(c.inicio))].toSorted(([a], [b]) => a.localeCompare(b));

/** Una columna por box con su profesional, y una fila por hora. */
export const Grilla = ({ citas, tarjeta, columnas = 0 }: Props) => {
  const boxes = [...Map.groupBy(citas, (c) => c.box)].toSorted(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }));
  return (
    <table
      style={{ width: anchoTabla(boxes.length, Math.max(columnas, boxes.length)) }}
      className="table-fixed border-separate border-spacing-x-1 border-spacing-y-1 text-left">
      <thead>
        <tr>
          <th scope="col" className="sticky top-0 z-1 w-14 rounded-l bg-morado p-2 text-sm font-semibold text-white">
            Hora
          </th>
          {boxes.map(([box, suyas]) => (
            <th key={box} scope="col" className="sticky top-0 z-1 bg-morado p-2 font-semibold text-white">
              Box {box}
              <span className="block text-sm font-normal">{[...new Set(suyas.map((c) => c.profesionalId))].join(', ')}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {porHora(citas).map(([h, suyas]) => (
          <tr key={h}>
            <th scope="row" className="pt-2 align-top font-semibold tabular-nums">
              {h}
            </th>
            {boxes.map(([box]) => (
              <td key={box} className="h-px align-top">
                {/* Una hora recuperada tiene dos citas: la cancelada y la nueva. */}
                <div className="flex h-full flex-col gap-1">{suyas.filter((c) => c.box === box).map((c) => tarjeta(c, false))}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/** Las mismas citas agrupadas por hora, para pantallas angostas. */
export const ListaPorHora = ({ citas, tarjeta }: Props) => (
  <div className="grid gap-5">
    {porHora(citas).map(([h, suyas]) => (
      <section key={h} aria-labelledby={`hora-${h}`}>
        <h2 id={`hora-${h}`} className="mb-2 border-b-2 border-morado text-lg font-semibold tabular-nums">
          {h}
        </h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {suyas.map((c) => (
            <li key={c.citaId} className="flex flex-col">{tarjeta(c, true)}</li>
          ))}
        </ul>
      </section>
    ))}
  </div>
);
