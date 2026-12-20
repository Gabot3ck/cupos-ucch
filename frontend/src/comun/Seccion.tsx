import { useId, type ReactNode } from 'react';

type Props = { readonly titulo: string; readonly nivel?: 'h2' | 'h3'; readonly className?: string; readonly children: ReactNode };

/** Sección con encabezado visible, que también la nombra para el lector de pantalla. */
export const Seccion = ({ titulo, nivel: Encabezado = 'h3', className = '', children }: Props) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <Encabezado id={id} className="mb-2 text-lg font-semibold">
        {titulo}
      </Encabezado>
      {children}
    </section>
  );
};
