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

// Catálogos

export const Catalogos = z.object({
  centros: z.array(z.object({ id: z.string(), nombre: z.string(), codigoDeis: z.string(), region: z.string(), comuna: z.string() })),
  secretarias: z.array(z.object({ id: z.string(), nombre: z.string() })),
  especialidades: z.array(z.object({ codigo: z.number().int(), nombreOficial: z.string(), nombreCorto: z.string() })),
  profesionales: z.array(z.object({ id: z.string(), especialidadCodigo: z.number().int(), box: z.string() })),
  boxes: z.array(z.string()),
});
export type Catalogos = z.infer<typeof Catalogos>;
