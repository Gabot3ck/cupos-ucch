import { z } from 'zod';

/** Verifica que año, mes y día formen una fecha real del calendario. */
const esFechaReal = (texto: string): boolean => {
  const [a, m, d] = texto.slice(0, 10).split('-').map(Number) as [number, number, number];
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
};

/** Hora local de Chile, sin zona horaria: "YYYY-MM-DDTHH:mm". */
export const HoraLocal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, 'Usa el formato AAAA-MM-DDTHH:mm, sin zona horaria (ej. 2026-12-17T10:00)')
  .refine(esFechaReal, 'La fecha no existe en el calendario');
export type HoraLocal = z.infer<typeof HoraLocal>;

/** Fecha local: "YYYY-MM-DD". */
export const Fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD (ej. 2026-12-16)')
  .refine(esFechaReal, 'La fecha no existe en el calendario');
export type Fecha = z.infer<typeof Fecha>;

export const EstadoCita = z.enum(['agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio']);
export type EstadoCita = z.infer<typeof EstadoCita>;

/** Lo que la pantalla puede ofrecer: un destino de R1 o el atajo de confirmar y registrar la llegada. */
export const Accion = z.enum([...EstadoCita.options, 'confirmar_y_llegar']);
export type Accion = z.infer<typeof Accion>;

export const MotivoCancelacion = z.enum(['otra_hora', 'no_puede_asistir', 'ya_no_necesita', 'error_agendamiento', 'otro']);
export type MotivoCancelacion = z.infer<typeof MotivoCancelacion>;

/** Motivos que pueden quedar registrados; `sin_informacion` solo lo usa la carga inicial. */
export const MotivoRegistrado = z.enum([...MotivoCancelacion.options, 'sin_informacion']);
export type MotivoRegistrado = z.infer<typeof MotivoRegistrado>;

export const Respuesta = z.enum(['acepta', 'rechaza', 'no_contesta']);
export type Respuesta = z.infer<typeof Respuesta>;

export const EstadoCupo = z.enum(['libre', 'en_oferta', 'recuperado', 'sin_candidatos', 'vencido']);
export type EstadoCupo = z.infer<typeof EstadoCupo>;

export const Prioridad = z.enum(['Alta', 'Media', 'Baja']);
export type Prioridad = z.infer<typeof Prioridad>;

export const ErrorApi = z.object({
  codigo: z.string(),
  regla: z.string(),
  mensaje: z.string(),
});
export type ErrorApi = z.infer<typeof ErrorApi>;
