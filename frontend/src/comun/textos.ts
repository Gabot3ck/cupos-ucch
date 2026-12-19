import type { Accion, EstadoCita, EstadoCupo, EstadoOferta, MotivoRegistrado } from '@cupos/compartido';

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

export const MOTIVO: Record<MotivoRegistrado, string> = {
  aviso_paciente: 'Aviso del paciente',
  salud: 'Salud',
  transporte: 'Transporte',
  otro: 'Otro',
  sin_informacion: 'Sin información',
};
