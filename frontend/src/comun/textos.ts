import type { Accion, EstadoCita, EstadoCupo, EstadoOferta, MotivoCancelacion, MotivoRegistrado } from '@cupos/compartido';

// Nombres que lee la secretaria. Un valor nuevo en la API no compila hasta tener el suyo.

export const ESTADO_CITA: Record<EstadoCita, string> = {
  agendada: 'Agendada',
  confirmada: 'Confirmada',
  llego: 'Llegó',
  atendida: 'Atendida',
  cancelada: 'Cancelada',
  no_asistio: 'No asistió',
};

export const ACCION: Record<Exclude<Accion, 'agendada'>, string> = {
  confirmada: 'Confirmar',
  llego: 'Llegó',
  confirmar_y_llegar: 'Confirmar y registrar llegada',
  atendida: 'Atendida',
  no_asistio: 'No asistió',
  cancelada: 'Cancelar',
};

export const ESTADO_CUPO: Record<EstadoCupo, string> = {
  libre: 'Libre',
  en_oferta: 'En oferta',
  recuperado: 'Recuperado',
  sin_candidatos: 'Sin candidatos',
  vencido: 'Vencido',
};

export const ESTADO_OFERTA: Record<EstadoOferta, string> = {
  pendiente: 'Esperando respuesta',
  acepta: 'Aceptó',
  rechaza: 'Rechazó',
  no_contesta: 'No contestó',
  sin_efecto: 'Sin efecto: aceptó otro cupo',
};

/** Motivos que se pueden elegir al cancelar, en el orden en que se muestran. */
export const MOTIVOS_CANCELACION = ['otra_hora', 'no_puede_asistir', 'ya_no_necesita', 'error_agendamiento', 'otro'] as const satisfies readonly MotivoCancelacion[];

export const MOTIVO: Record<MotivoRegistrado, string> = {
  otra_hora: 'Pide otra hora',
  no_puede_asistir: 'No puede asistir',
  ya_no_necesita: 'Ya no necesita la atención',
  error_agendamiento: 'Error de agendamiento',
  otro: 'Otro',
  sin_informacion: 'Sin información',
};
