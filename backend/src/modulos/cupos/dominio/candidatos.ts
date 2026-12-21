import type { Fecha, HoraLocal, Prioridad } from '@cupos/compartido';
import { diasEntre, fechaDe, seSolapan, type Intervalo } from '../../../dominio/tiempo.js';

export type EntradaLista = {
  readonly pacienteId: string;
  readonly especialidadCodigo: number;
  readonly prioridad: Prioridad;
  readonly fechaIngreso: Fecha;
  readonly centroId: string;
};
export type CupoBase = Intervalo & { readonly citaId: string; readonly especialidadCodigo: number; readonly centroId: string };
/** Cita no cancelada de una persona. */
export type CitaActiva = Intervalo & { readonly pacienteId: string; readonly citaId: string };

export type Elegible = EntradaLista & {
  /** Lugar en el orden de R3 entre los elegibles, desde 1. */
  readonly posicion: number;
  readonly diasEsperando: number;
  readonly otraOfertaAbierta: boolean;
  /** La última vez que rechazó o no contestó otro cupo de ese mismo día: no excluye, solo avisa. */
  readonly respondioEseDia: RespuestaEseDia | null;
};
/** Respuesta negativa a otro cupo del mismo día. */
export type RespuestaEseDia = { readonly respuesta: 'rechaza' | 'no_contesta'; readonly inicio: HoraLocal };
export type Saltado = EntradaLista & {
  readonly motivo: 'otro_centro' | 'cita_a_esa_hora' | 'ya_ofrecido' | 'ofrecido_esa_hora';
  readonly citaConflicto: string | null;
};
export type Candidatos = { readonly elegibles: readonly Elegible[]; readonly saltados: readonly Saltado[] };

export type EntradaCandidatos = {
  readonly cupo: CupoBase;
  /** Solo quienes siguen en espera. */
  readonly lista: readonly EntradaLista[];
  readonly citasActivas: readonly CitaActiva[];
  /** Pacientes que ya recibieron una oferta de este cupo. */
  readonly yaOfrecidos: readonly string[];
  /**
   * Pacientes que rechazaron o no contestaron esta misma hora en un cupo anterior: el de la
   * cita recuperada que se canceló, o los anteriores a él.
   */
  readonly ofrecidosEsaHora: readonly string[];
  /** Pacientes con una oferta sin responder de otro cupo. */
  readonly conOfertaAbierta: readonly string[];
  /** Respuestas negativas de cada persona a otros cupos del mismo día que este. */
  readonly respuestasEseDia: readonly (RespuestaEseDia & { readonly pacienteId: string })[];
  readonly ahora: HoraLocal;
};

const ORDEN_PRIORIDAD: Record<Prioridad, number> = { Alta: 0, Media: 1, Baja: 2 };

const compararTexto = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** R3: prioridad, luego fecha de ingreso más antigua y, si aún empatan, número de paciente. */
export const ordenarLista = (lista: readonly EntradaLista[]): readonly EntradaLista[] =>
  [...lista].sort(
    (a, b) =>
      ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad] ||
      compararTexto(a.fechaIngreso, b.fechaIngreso) ||
      compararTexto(a.pacienteId, b.pacienteId),
  );

/** R4: separa a quienes pueden recibir el cupo de quienes se saltan, con el motivo. */
export const calcularCandidatos = (e: EntradaCandidatos): Candidatos => {
  const yaOfrecidos = new Set(e.yaOfrecidos);
  const ofrecidosEsaHora = new Set(e.ofrecidosEsaHora);
  const conOfertaAbierta = new Set(e.conOfertaAbierta);
  const ultimaRespuesta = new Map<string, RespuestaEseDia>();
  for (const { pacienteId, respuesta, inicio } of e.respuestasEseDia) {
    const previa = ultimaRespuesta.get(pacienteId);
    if (previa === undefined || inicio > previa.inicio) ultimaRespuesta.set(pacienteId, { respuesta, inicio });
  }
  const conflictos = new Map(e.citasActivas.filter((c) => seSolapan(c, e.cupo)).map((c) => [c.pacienteId, c.citaId]));

  const motivoDeSalto = (p: EntradaLista): Pick<Saltado, 'motivo' | 'citaConflicto'> | null => {
    if (yaOfrecidos.has(p.pacienteId)) return { motivo: 'ya_ofrecido', citaConflicto: null };
    if (ofrecidosEsaHora.has(p.pacienteId)) return { motivo: 'ofrecido_esa_hora', citaConflicto: null };
    if (p.centroId !== e.cupo.centroId) return { motivo: 'otro_centro', citaConflicto: null };
    const citaConflicto = conflictos.get(p.pacienteId);
    return citaConflicto === undefined ? null : { motivo: 'cita_a_esa_hora', citaConflicto };
  };

  const evaluados = ordenarLista(e.lista.filter((p) => p.especialidadCodigo === e.cupo.especialidadCodigo)).map((persona) => ({
    persona,
    salto: motivoDeSalto(persona),
  }));
  const hoy = fechaDe(e.ahora);

  return {
    elegibles: evaluados
      .filter(({ salto }) => salto === null)
      .map(({ persona }, i) => ({
        ...persona,
        posicion: i + 1,
        diasEsperando: diasEntre(persona.fechaIngreso, hoy),
        otraOfertaAbierta: conOfertaAbierta.has(persona.pacienteId),
        respondioEseDia: ultimaRespuesta.get(persona.pacienteId) ?? null,
      })),
    saltados: evaluados.flatMap(({ persona, salto }) => (salto === null ? [] : [{ ...persona, ...salto }])),
  };
};
