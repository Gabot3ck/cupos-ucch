import type { Panel } from '@cupos/compartido';

export type Dato = { readonly nombre: string; readonly valor: number };

/** Barras horizontales de un solo color, con el número al final. */
export const Barras = ({ datos }: { datos: readonly Dato[] }) => {
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <ul className="grid gap-2.5">
      {datos.map(({ nombre, valor }) => (
        <li key={nombre} className="grid grid-cols-[minmax(0,11rem)_1fr] items-center gap-3 text-sm sm:text-base">
          <span>{nombre}</span>
          <span className="flex items-center gap-2 border-l border-linea">
            <span aria-hidden="true" className="h-5 rounded-r bg-morado-2" style={{ width: `${(valor / maximo) * 85}%` }} />
            <span className="font-semibold tabular-nums">{valor}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};

/** Los cupos liberados, repartidos por resultado. La leyenda lleva los valores. */
export const BarraResultado = ({ recuperados, enCurso, perdidos }: Pick<Panel, 'recuperados' | 'enCurso' | 'perdidos'>) => {
  const partes = [
    { nombre: 'Recuperados', valor: recuperados, color: 'bg-morado-2' },
    { nombre: 'En curso', valor: enCurso, color: 'bg-azul' },
    { nombre: 'Perdidos', valor: perdidos, color: 'bg-[#8a8a8a]' },
  ];
  return (
    <div className="grid gap-3">
      <div aria-hidden="true" className="flex h-8 gap-0.5">
        {partes.map(({ nombre, valor, color }) =>
          valor > 0 ? <span key={nombre} className={`first:rounded-l last:rounded-r ${color}`} style={{ flexGrow: valor, flexBasis: 0 }} /> : null,
        )}
      </div>
      <ul aria-label="Cupos liberados por resultado" className="flex flex-wrap gap-x-8 gap-y-2">
        {partes.map(({ nombre, valor, color }) => (
          <li key={nombre} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-3.5 rounded-sm ${color}`} />
            <span>{nombre}</span>
            <span className="font-semibold tabular-nums">{valor}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
