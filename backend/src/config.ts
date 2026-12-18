import { z } from 'zod';

export type Config = {
  readonly puerto: number;
  readonly databaseUrl: string;
  readonly databaseUrlAdmin: string;
  readonly datosDir: string;
  readonly limiteDemosPorHora: number;
  readonly confiarEnProxy: boolean;
};

const Entorno = z.object({
  PUERTO: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  DATABASE_URL_ADMIN: z.string().min(1),
  DATOS_DIR: z.string().min(1).default('../datos'),
  LIMITE_DEMOS_POR_HORA: z.coerce.number().int().positive().default(30),
  CONFIAR_EN_PROXY: z.string().optional(),
});

/** Lee y valida la configuración desde las variables de entorno. */
export const leerConfig = (env: NodeJS.ProcessEnv): Config => {
  const r = Entorno.safeParse(env);
  if (!r.success) {
    const detalle = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Configuración inválida. Revisa las variables de entorno → ${detalle}`);
  }
  const e = r.data;
  return {
    puerto: e.PUERTO,
    databaseUrl: e.DATABASE_URL,
    databaseUrlAdmin: e.DATABASE_URL_ADMIN,
    datosDir: e.DATOS_DIR,
    limiteDemosPorHora: e.LIMITE_DEMOS_POR_HORA,
    confiarEnProxy: e.CONFIAR_EN_PROXY === '1',
  };
};
