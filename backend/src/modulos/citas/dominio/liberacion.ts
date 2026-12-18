import type { HoraLocal } from '@cupos/compartido';
import { aMinutos } from '../../../dominio/tiempo.js';

/** R2: anticipación mínima para que una cancelación libere el cupo. */
export const MINUTOS_PARA_LIBERAR = 60;

/** R2: una cancelación libera cupo si faltan 60 minutos o más para el inicio. */
export const liberaCupo = (inicio: HoraLocal, canceladaEn: HoraLocal): boolean =>
  aMinutos(inicio) - aMinutos(canceladaEn) >= MINUTOS_PARA_LIBERAR;
