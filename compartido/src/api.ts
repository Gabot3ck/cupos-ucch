// Esquemas de peticiones y respuestas de cada ruta de la API.
import { z } from 'zod';
import { Accion, EstadoCita, EstadoCupo, Fecha, HoraLocal, MotivoCancelacion, Prioridad, Respuesta } from './comunes.js';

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

// Cupos y ofertas

export const CupoResumen = z.object({
  cupoId: z.string().meta({ description: 'Identificador de la cita cancelada que liberó el cupo' }),
  inicio: HoraLocal,
  fin: HoraLocal,
  box: z.string(),
  profesionalId: z.string(),
  especialidadCodigo: z.number().int(),
  especialidad: z.string(),
  centroId: z.string(),
  liberadoEn: HoraLocal,
  estado: EstadoCupo,
  ofertaAbierta: z.object({ ofertaId: z.string(), pacienteId: z.string() }).nullable(),
});
export type CupoResumen = z.infer<typeof CupoResumen>;

export const ListaCupos = z.object({ cupos: z.array(CupoResumen) });
export type ListaCupos = z.infer<typeof ListaCupos>;

export const EstadoOferta = z.enum(['pendiente', ...Respuesta.options, 'sin_efecto']);
export type EstadoOferta = z.infer<typeof EstadoOferta>;

export const OfertaHistorial = z.object({
  ofertaId: z.uuid(),
  cupoId: z.string(),
  pacienteId: z.string(),
  secretariaId: z.string(),
  creadaSim: HoraLocal,
  creadaReal: z.string().meta({ description: 'Hora real, ISO 8601 en UTC' }),
  respuesta: Respuesta.nullable(),
  respondidaSim: HoraLocal.nullable(),
  respondidaPor: z.string().nullable(),
  estado: EstadoOferta.meta({ description: 'sin_efecto: la persona aceptó otro cupo antes de responder' }),
});
export type OfertaHistorial = z.infer<typeof OfertaHistorial>;

const PersonaEnEspera = z.object({
  pacienteId: z.string(),
  especialidadCodigo: z.number().int(),
  prioridad: Prioridad,
  fechaIngreso: Fecha,
  centroId: z.string(),
});

export const CandidatosCupo = z.object({
  cupo: CupoResumen,
  elegibles: z.array(
    PersonaEnEspera.extend({
      posicion: z.number().int(),
      diasEsperando: z.number().int(),
      otraOfertaAbierta: z.boolean(),
      respondioEseDia: z
        .object({ respuesta: z.enum(['rechaza', 'no_contesta']), inicio: HoraLocal })
        .nullable()
        .meta({ description: 'La última vez que rechazó o no contestó otro cupo de ese día; solo avisa' }),
    }),
  ),
  saltados: z.array(
    PersonaEnEspera.extend({ motivo: z.enum(['otro_centro', 'cita_a_esa_hora', 'ya_ofrecido', 'ofrecido_esa_hora']), citaConflicto: z.string().nullable() }),
  ),
  explicacion: z.string().nullable().meta({ description: 'Por qué corresponde a la primera persona' }),
  ofertas: z.array(OfertaHistorial),
});
export type CandidatosCupo = z.infer<typeof CandidatosCupo>;

export const NuevaOferta = z.object({
  secretariaId: z.string().min(1),
  pacienteEsperado: z.string().min(1).meta({ description: 'A quién muestra la pantalla; si la lista cambió, responde 409' }),
});
export type NuevaOferta = z.infer<typeof NuevaOferta>;

export const OfertaCreada = z.object({ oferta: OfertaHistorial });
export type OfertaCreada = z.infer<typeof OfertaCreada>;

export const ParamOferta = z.object({ id: z.uuid() });

export const NuevaRespuesta = z.object({ respuesta: Respuesta, secretariaId: z.string().min(1) });
export type NuevaRespuesta = z.infer<typeof NuevaRespuesta>;

export const RespuestaRegistrada = z.object({
  oferta: OfertaHistorial,
  siguienteOferta: OfertaHistorial.nullable(),
  citaCreada: z.string().nullable(),
});
export type RespuestaRegistrada = z.infer<typeof RespuestaRegistrada>;

export const FiltroOfertas = z.object({
  cupoId: z.string().optional(),
  pacienteId: z.string().optional(),
  respuesta: Respuesta.optional(),
});
export type FiltroOfertas = z.infer<typeof FiltroOfertas>;

export const ListaOfertas = z.object({ ofertas: z.array(OfertaHistorial) });
export type ListaOfertas = z.infer<typeof ListaOfertas>;

// Panel de la jefa

export const ConsultaPanel = z.object({ desde: Fecha.optional(), hasta: Fecha.optional() });
export type ConsultaPanel = z.infer<typeof ConsultaPanel>;

const Conteo = z.number().int();

export const Panel = z.object({
  desde: Fecha,
  hasta: Fecha,
  liberados: Conteo.meta({ description: 'Horas de box con al menos un cupo; la misma hora cuenta una vez' }),
  recuperados: Conteo.meta({ description: 'Horas liberadas que hoy tienen una cita nueva no cancelada' }),
  enCurso: Conteo.meta({ description: 'Horas liberadas, sin recuperar y que aún no comienzan' }),
  perdidos: Conteo.meta({ description: 'Horas liberadas que comenzaron sin recuperarse' }),
  recuperacion: z.number().nullable().meta({ description: 'recuperados / liberados, de 0 a 1; null si no hay liberados' }),
  motivosPerdida: z.object({
    inasistencias: Conteo,
    cancelacionesTardias: Conteo.meta({ description: 'Canceladas con menos de 60 minutos: no liberan cupo' }),
    vencidosSinRecuperar: Conteo.meta({ description: 'Perdidos sin contar los de cancelación tardía: un motivo por hora' }),
  }),
  motivosCancelacion: z.object({
    otra_hora: Conteo,
    no_puede_asistir: Conteo,
    ya_no_necesita: Conteo,
    error_agendamiento: Conteo,
    otro: Conteo,
    sin_informacion: Conteo,
  }),
});
export type Panel = z.infer<typeof Panel>;

// Recordatorios

export const Recordatorio = z.object({
  citaId: z.string(),
  inicio: HoraLocal,
  estado: z.enum(['agendada', 'confirmada']),
  inasistencias90: z.number().int(),
  enRiesgo: z.boolean(),
  pacienteId: z.string(),
  profesionalId: z.string(),
  box: z.string(),
  especialidad: z.string(),
  motivo: z.string().meta({ description: 'Por qué conviene recordar esta cita' }),
});
export type Recordatorio = z.infer<typeof Recordatorio>;

export const ListaRecordatorios = z.object({ fecha: Fecha, recordatorios: z.array(Recordatorio) });
export type ListaRecordatorios = z.infer<typeof ListaRecordatorios>;
