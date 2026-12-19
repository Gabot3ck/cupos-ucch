import type { HoraLocal, Respuesta } from '@cupos/compartido';
import { exito, fallo, type Resultado } from '../../../dominio/resultado.js';
import { aMinutos } from '../../../dominio/tiempo.js';

/**
 * R5: valida la respuesta a una oferta y dice si corresponde ofrecer a la siguiente persona.
 * Desde la hora de inicio, una oferta pendiente solo se puede cerrar, sin pasar a nadie más.
 */
export const validarRespuesta = (e: {
  readonly respuesta: Respuesta;
  readonly yaRespondida: boolean;
  readonly sinEfecto: boolean;
  readonly inicio: HoraLocal;
  readonly ahora: HoraLocal;
}): Resultado<{ readonly pasarASiguiente: boolean }> => {
  if (e.yaRespondida) {
    return fallo({
      codigo: 'OFERTA_YA_RESPONDIDA',
      regla: 'R5',
      mensaje: 'Esta oferta ya tiene una respuesta registrada y no se puede cambiar. Actualiza la pantalla.',
      http: 409,
    });
  }
  if (e.sinEfecto) {
    return fallo({
      codigo: 'OFERTA_SIN_EFECTO',
      regla: 'R5',
      mensaje: 'Esta persona ya aceptó otro cupo. Ofrece este a la siguiente persona de la lista.',
      http: 409,
    });
  }
  const vencido = aMinutos(e.ahora) >= aMinutos(e.inicio);
  if (e.respuesta === 'acepta') {
    return vencido
      ? fallo({
          codigo: 'CUPO_VENCIDO',
          regla: 'VENCIMIENTO',
          mensaje: 'El cupo ya comenzó: no se puede aceptar. Cierra la oferta como rechazada o no contestada.',
          http: 409,
        })
      : exito({ pasarASiguiente: false });
  }
  return exito({ pasarASiguiente: !vencido });
};
