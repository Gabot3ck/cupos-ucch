import type { EstadoCupo, HoraLocal, Respuesta } from '@cupos/compartido';
import { exito, fallo, type ErrorRegla, type Resultado } from '../../../dominio/resultado.js';
import { aMinutos } from '../../../dominio/tiempo.js';
import type { Elegible } from './candidatos.js';

export type OfertaVista = {
  readonly ofertaId: string;
  readonly pacienteId: string;
  readonly respuesta: Respuesta | null;
  /** Sin respuesta, y la persona ya salió de la lista con otra cita. */
  readonly sinEfecto: boolean;
};

/** El estado no se guarda: se calcula. Gana el primer caso que se cumpla. */
export const estadoCupo = (e: {
  readonly inicio: HoraLocal;
  readonly ahora: HoraLocal;
  readonly ofertas: readonly OfertaVista[];
  readonly quedanCandidatos: boolean;
}): EstadoCupo => {
  if (e.ofertas.some((o) => o.respuesta === 'acepta')) return 'recuperado';
  if (aMinutos(e.ahora) >= aMinutos(e.inicio)) return 'vencido';
  if (e.ofertas.some((o) => o.respuesta === null && !o.sinEfecto)) return 'en_oferta';
  return e.quedanCandidatos ? 'libre' : 'sin_candidatos';
};

const SIN_CANDIDATOS: ErrorRegla = {
  codigo: 'SIN_CANDIDATOS',
  regla: 'R4',
  mensaje: 'No queda nadie en la lista de espera que cumpla las condiciones para este cupo.',
  http: 409,
};

/** Por qué cada estado impide ofrecer; `libre` no lo impide. */
const IMPEDIMENTOS: Record<Exclude<EstadoCupo, 'libre'>, ErrorRegla> = {
  recuperado: {
    codigo: 'CUPO_RECUPERADO',
    regla: 'R5',
    mensaje: 'Este cupo ya fue aceptado: no admite ofertas nuevas.',
    http: 409,
  },
  vencido: { codigo: 'CUPO_VENCIDO', regla: 'VENCIMIENTO', mensaje: 'El cupo ya comenzó: no admite ofertas nuevas.', http: 409 },
  en_oferta: { codigo: 'OFERTA_EN_CURSO', regla: 'R5', mensaje: 'Registra primero la respuesta de la oferta abierta.', http: 409 },
  sin_candidatos: SIN_CANDIDATOS,
};

/** Valida que se pueda ofrecer y que la pantalla vea a la misma persona que corresponde por R3. */
export const validarNuevaOferta = (e: {
  readonly estado: EstadoCupo;
  readonly primero: Elegible | undefined;
  readonly pacienteEsperado: string;
}): Resultado<Elegible> => {
  if (e.estado !== 'libre') return fallo(IMPEDIMENTOS[e.estado]);
  if (e.primero === undefined) return fallo(SIN_CANDIDATOS);
  if (e.primero.pacienteId !== e.pacienteEsperado) {
    return fallo({
      codigo: 'CANDIDATO_CAMBIO',
      regla: 'R3',
      mensaje: `La lista cambió: ahora corresponde ofrecer a ${e.primero.pacienteId}. Revisa el orden actualizado.`,
      http: 409,
    });
  }
  return exito(e.primero);
};
