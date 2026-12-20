import type { ReactNode } from 'react';

type Props = {
  readonly nombre: string;
  readonly valor: string;
  readonly alElegir: (valor: string) => void;
  /** Texto de la opción vacía; sin él, siempre hay un valor elegido. */
  readonly vacio?: string;
  readonly children: ReactNode;
};

export const Selector = ({ nombre, valor, alElegir, vacio, children }: Props) => (
  <label className="grid gap-0.5 text-sm text-texto-2">
    {nombre}
    <select
      value={valor}
      onChange={(e) => alElegir(e.target.value)}
      className="min-h-11 max-w-full border-b border-texto-2 bg-white pr-2 text-base font-medium text-texto"
    >
      {vacio === undefined ? null : <option value="">{vacio}</option>}
      {children}
    </select>
  </label>
);
