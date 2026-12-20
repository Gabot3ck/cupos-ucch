import { createContext, use } from 'react';
import type { HoraLocal } from '@cupos/compartido';

export type Demo = {
  readonly demoId: string;
  /** Hora simulada de la demo. */
  readonly ahora: HoraLocal;
  readonly secretariaId: string;
  readonly elegirSecretaria: (id: string) => void;
  /** Crea otra demo y cambia a ella; la anterior no se toca. */
  readonly empezarDeNuevo: () => Promise<void>;
};

export const ContextoDemo = createContext<Demo | null>(null);

export const usarDemo = (): Demo => {
  const demo = use(ContextoDemo);
  if (!demo) throw new Error('usarDemo necesita ProveedorDemo');
  return demo;
};
