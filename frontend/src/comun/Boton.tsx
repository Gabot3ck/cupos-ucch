import type { ComponentProps } from 'react';

const VARIANTES = {
  principal: 'bg-morado text-white hover:bg-morado-2 disabled:bg-morado/55',
  secundario: 'border border-morado bg-white text-morado hover:bg-halo disabled:border-linea disabled:text-texto-2',
  /** Sobre la banda morada. */
  claro: 'bg-white text-morado hover:bg-lila disabled:bg-lila',
  contorno: 'border border-white text-white hover:bg-morado-2 disabled:opacity-60',
} as const;

type Props = ComponentProps<'button'> & { readonly variante?: keyof typeof VARIANTES };

export const Boton = ({ variante = 'principal', className = '', type = 'button', ...resto }: Props) => (
  <button
    type={type}
    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded px-5 py-2 font-semibold disabled:cursor-default ${VARIANTES[variante]} ${className}`}
    {...resto}
  />
);
