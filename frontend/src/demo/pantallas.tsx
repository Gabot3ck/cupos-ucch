import type { ReactNode } from 'react';
import { esErrorDeApi } from '../api/cliente';

export const faltaLaDemo = (e: unknown): boolean =>
  esErrorDeApi(e) && (e.codigo === 'DEMO_NO_EXISTE' || e.codigo === 'DEMO_INVALIDA');

/** Pantalla sin cabecera, para cuando todavía no hay una demo. */
export const PantallaSola = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-5 p-6">{children}</main>
);

export const DemoNoExiste = ({ children }: { children: ReactNode }) => (
  <PantallaSola>
    <h1 className="text-2xl font-semibold">Esta demo no existe</h1>
    <p>El enlace puede estar incompleto, o la demo ya no está disponible.</p>
    {children}
  </PantallaSola>
);
