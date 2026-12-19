import type { HoraLocal } from '@cupos/compartido';
import { exito, fallo, type Resultado } from '../../dominio/resultado.js';
import { aMinutos } from '../../dominio/tiempo.js';

/** Fecha de referencia de los datos (LEEME.txt): las citas anteriores ya ocurrieron. */
export const HORA_INICIAL: HoraLocal = '2026-12-16T12:00';
/** Última hora simulada permitida: cierre de la agenda del 18-12. */
export const HORA_MAXIMA: HoraLocal = '2026-12-18T18:00';

/** La hora simulada solo avanza y no pasa del máximo, para que el historial sea coherente. */
export const validarNuevaHora = (actual: HoraLocal, nueva: HoraLocal): Resultado<HoraLocal> => {
  if (aMinutos(nueva) < aMinutos(actual)) {
    return fallo({
      codigo: 'RELOJ_ATRAS',
      regla: 'RELOJ',
      mensaje: 'La hora simulada solo avanza. Para volver atrás, empieza una demo nueva.',
      http: 409,
    });
  }
  if (aMinutos(nueva) > aMinutos(HORA_MAXIMA)) {
    return fallo({
      codigo: 'RELOJ_FUERA_DE_RANGO',
      regla: 'RELOJ',
      mensaje: 'La hora simulada llega hasta el 18-12 18:00, el fin de la agenda.',
      http: 409,
    });
  }
  return exito(nueva);
};
