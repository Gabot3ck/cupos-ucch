// Esquemas de peticiones y respuestas de cada ruta de la API.
import { z } from 'zod';
import { HoraLocal } from './comunes.js';

// Demos y reloj

export const DemoCreada = z.object({ demoId: z.uuid(), ahora: HoraLocal });
export type DemoCreada = z.infer<typeof DemoCreada>;

export const Reloj = z.object({ ahora: HoraLocal, minimo: HoraLocal, maximo: HoraLocal });
export type Reloj = z.infer<typeof Reloj>;

export const CambioReloj = z.object({ ahora: HoraLocal });
export type CambioReloj = z.infer<typeof CambioReloj>;
