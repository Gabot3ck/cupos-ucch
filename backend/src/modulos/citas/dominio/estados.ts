import type { Accion, EstadoCita, HoraLocal } from '@cupos/compartido';
import { exito, fallo, type ErrorRegla, type Resultado } from '../../../dominio/resultado.js';
import { aMinutos, fechaDe } from '../../../dominio/tiempo.js';

export type CitaEstado = { readonly estado: EstadoCita; readonly inicio: HoraLocal };

/** R1: destinos válidos desde cada estado. Todo lo demás se rechaza. */
const TRANSICIONES: Record<EstadoCita, readonly EstadoCita[]> = {
  agendada: ['confirmada', 'cancelada', 'no_asistio'],
  confirmada: ['llego', 'cancelada', 'no_asistio'],
  llego: ['atendida'],
  atendida: [],
  cancelada: [],
  no_asistio: [],
};

const transicionInvalida = (de: EstadoCita, a: EstadoCita): ErrorRegla => {
  const destinos = TRANSICIONES[de];
  const salida =
    destinos.length === 0
      ? `Desde ${de} no hay cambios posibles.`
      : `Desde ${de} se puede pasar a: ${destinos.join(', ')}.`;
  return { codigo: 'TRANSICION_INVALIDA', regla: 'R1', mensaje: `No se puede pasar de ${de} a ${a}. ${salida}`, http: 409 };
};

/** "2026-12-17T10:00" → "17-12 10:00" */
const horaLegible = (h: HoraLocal): string => `${h.slice(8, 10)}-${h.slice(5, 7)} ${h.slice(11)}`;

/** "2026-12-17T10:00" → "17-12" */
const diaLegible = (h: HoraLocal): string => horaLegible(h).slice(0, 5);

const yaComenzo = (cita: CitaEstado, ahora: HoraLocal): boolean => aMinutos(ahora) >= aMinutos(cita.inicio);

/**
 * R1: valida un cambio de estado. `no_asistio` solo se acepta desde la hora de inicio y
 * `llego`, desde el día de la cita: registrarlo antes por error no se podría deshacer.
 */
export const validarCambio = (cita: CitaEstado, a: EstadoCita, ahora: HoraLocal): Resultado<EstadoCita> => {
  if (!TRANSICIONES[cita.estado].includes(a)) return fallo(transicionInvalida(cita.estado, a));
  if (a === 'llego' && fechaDe(ahora) < fechaDe(cita.inicio)) {
    return fallo({
      codigo: 'LLEGADA_ANTES_DEL_DIA',
      regla: 'R1',
      mensaje: `Solo se puede registrar la llegada el día de la cita (${diaLegible(cita.inicio)}).`,
      http: 409,
    });
  }
  if (a === 'no_asistio' && !yaComenzo(cita, ahora)) {
    return fallo({
      codigo: 'NO_ASISTIO_ANTES_DE_HORA',
      regla: 'R1',
      mensaje: `Solo se puede marcar no asistió desde la hora de inicio (${horaLegible(cita.inicio)}).`,
      http: 409,
    });
  }
  return exito(a);
};

/** Transiciones que registra la llegada: quien no había confirmado pasa antes por `confirmada`. */
export const validarLlegada = (cita: CitaEstado, ahora: HoraLocal): Resultado<readonly EstadoCita[]> => {
  const porConfirmar = cita.estado === 'agendada';
  const llegada = validarCambio(porConfirmar ? { ...cita, estado: 'confirmada' } : cita, 'llego', ahora);
  if (!llegada.ok) return llegada;
  return exito(porConfirmar ? ['confirmada', 'llego'] : ['llego']);
};

/** Acciones que la pantalla puede mostrar para una cita a la hora dada. */
export const accionesPermitidas = (cita: CitaEstado, ahora: HoraLocal): readonly Accion[] => {
  const destinos = TRANSICIONES[cita.estado].filter((a) => validarCambio(cita, a, ahora).ok);
  return cita.estado === 'agendada' && validarLlegada(cita, ahora).ok ? [...destinos, 'confirmar_y_llegar'] : destinos;
};
