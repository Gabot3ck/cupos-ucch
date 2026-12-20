import type { ReactNode } from 'react';

const ESTILOS = { error: 'border-morado bg-gris font-medium', exito: 'border-azul bg-halo' } as const;

/** Un error interrumpe al lector de pantalla; un éxito espera su turno. */
export const Aviso = ({ tipo, children }: { tipo: keyof typeof ESTILOS; children: ReactNode }) => (
  <div role={tipo === 'error' ? 'alert' : 'status'} className={`border-l-4 px-4 py-3 ${ESTILOS[tipo]}`}>
    {children}
  </div>
);
