import { useId, type ReactNode } from 'react';

/** Sección con encabezado visible, que también la nombra para el lector de pantalla. */
export const Seccion = ({ titulo, className = '', children }: { titulo: string; className?: string; children: ReactNode }) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <h3 id={id} className="mb-2 text-lg font-semibold">
        {titulo}
      </h3>
      {children}
    </section>
  );
};
