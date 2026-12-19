// Esquemas de peticiones y respuestas de cada ruta de la API.
import { z } from 'zod';
import { Accion, EstadoCita, Fecha, HoraLocal, MotivoCancelacion } from './comunes.js';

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

// Agenda y citas

export const Riesgo = z.object({ enRiesgo: z.boolean(), inasistencias90: z.number().int() });
export type Riesgo = z.infer<typeof Riesgo>;

export const CitaAgenda = z.object({
  citaId: z.string(),
  inicio: HoraLocal,
  fin: HoraLocal,
  profesionalId: z.string(),
  box: z.string(),
  especialidadCodigo: z.number().int(),
  especialidad: z.string().meta({ description: 'Nombre corto' }),
  tipoConsultaCodigo: z.number().int(),
  pacienteId: z.string(),
  estado: EstadoCita,
  riesgo: Riesgo,
  acciones: z.array(Accion).meta({ description: 'Lo que se puede hacer con la cita a la hora simulada' }),
  cupoOrigenId: z.string().nullable().meta({ description: 'Cupo recuperado que dio origen a la cita' }),
});
export type CitaAgenda = z.infer<typeof CitaAgenda>;

export const ConsultaAgenda = z.object({ fecha: Fecha.optional() });
export const Agenda = z.object({ fecha: Fecha, citas: z.array(CitaAgenda) });
export type Agenda = z.infer<typeof Agenda>;

export const ParamId = z.object({ id: z.string().min(1) });

export const CambioEstado = z
  .object({ estado: EstadoCita, secretariaId: z.string().min(1), motivo: MotivoCancelacion.optional() })
  .refine((c) => c.estado !== 'cancelada' || c.motivo !== undefined, {
    path: ['motivo'],
    error: `Al cancelar, indica el motivo: ${MotivoCancelacion.options.join(', ')}`,
  })
  .refine((c) => c.estado === 'cancelada' || c.motivo === undefined, {
    path: ['motivo'],
    error: 'El motivo solo corresponde al cancelar',
  });
export type CambioEstado = z.infer<typeof CambioEstado>;

export const CambioEstadoHecho = z.object({ cita: CitaAgenda, cupoLiberado: z.boolean(), cupoId: z.string().nullable() });
export type CambioEstadoHecho = z.infer<typeof CambioEstadoHecho>;

export const Llegada = z.object({ secretariaId: z.string().min(1) });
export type Llegada = z.infer<typeof Llegada>;

export const LlegadaHecha = z.object({ cita: CitaAgenda });
export type LlegadaHecha = z.infer<typeof LlegadaHecha>;
