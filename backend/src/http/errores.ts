import type { ErrorRequestHandler, Response } from 'express';
import type { ErrorApi } from '@cupos/compartido';
import type { ErrorRegla } from '../dominio/resultado.js';

type ErrorPg = { code?: unknown; constraint?: unknown };

const CONFLICTOS: Record<string, Omit<ErrorRegla, 'http'>> = {
  citas_box_sin_solape: {
    codigo: 'BOX_OCUPADO',
    regla: 'R6',
    mensaje: 'Ese box ya tiene una cita a esa hora. Revisa la agenda del box.',
  },
  citas_paciente_sin_solape: {
    codigo: 'PACIENTE_CON_CITA',
    regla: 'R4',
    mensaje: 'La persona ya tiene otra cita a esa hora. Ofrece el cupo a la siguiente de la lista.',
  },
  ofertas_un_paciente_por_cupo: {
    codigo: 'OFERTA_DUPLICADA',
    regla: 'R5',
    mensaje: 'Esta persona ya recibió una oferta de este cupo. Actualiza la pantalla para ver el estado actual.',
  },
  respuestas_oferta_pkey: {
    codigo: 'OFERTA_YA_RESPONDIDA',
    regla: 'R5',
    mensaje: 'Esta oferta ya tiene respuesta registrada. Actualiza la pantalla para ver el estado actual.',
  },
};

/** Traduce las violaciones de restricciones conocidas a errores de regla (409). Otro error → null. */
export const traducirErrorPg = (e: unknown): ErrorRegla | null => {
  if (typeof e !== 'object' || e === null) return null;
  const { code, constraint } = e as ErrorPg;
  if ((code !== '23P01' && code !== '23505') || typeof constraint !== 'string') return null;
  const conflicto = CONFLICTOS[constraint];
  return conflicto ? { ...conflicto, http: 409 } : null;
};

/** Responde un error de regla con el formato público { codigo, regla, mensaje }. */
export const responderError = (res: Response, e: ErrorRegla): void => {
  const cuerpo: ErrorApi = { codigo: e.codigo, regla: e.regla, mensaje: e.mensaje };
  res.status(e.http).json(cuerpo);
};

/** Último manejador de Express: JSON inválido, conflictos de la base y errores inesperados. */
export const manejadorErrores: ErrorRequestHandler = (err, _req, res, _next) => {
  const tipo = (err as { type?: string }).type;
  if (tipo === 'entity.parse.failed') {
    res.status(400).json({ codigo: 'JSON_INVALIDO', regla: 'ENTRADA', mensaje: 'El cuerpo de la petición no es JSON válido.' });
    return;
  }
  if (tipo === 'entity.too.large') {
    res.status(413).json({ codigo: 'CUERPO_DEMASIADO_GRANDE', regla: 'ENTRADA', mensaje: 'El cuerpo de la petición es demasiado grande.' });
    return;
  }
  const conflicto = traducirErrorPg(err);
  if (conflicto) {
    responderError(res, conflicto);
    return;
  }
  console.error(err);
  res.status(500).json({
    codigo: 'ERROR_INTERNO',
    regla: 'SERVIDOR',
    mensaje: 'Ocurrió un error inesperado. Intenta de nuevo; si persiste, empieza una demo nueva.',
  });
};
