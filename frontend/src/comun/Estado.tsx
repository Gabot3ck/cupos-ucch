import type { EstadoCita } from '@cupos/compartido';
import { Icono, type NombreIcono } from './Icono';
import { ESTADO_CITA } from './textos';

const ICONOS: Record<EstadoCita, NombreIcono> = {
  agendada: 'agenda',
  confirmada: 'listo',
  llego: 'persona',
  atendida: 'completo',
  cancelada: 'impedido',
  no_asistio: 'ausente',
};

/** Estado de una cita por ícono y texto, no solo por color. */
export const Estado = ({ estado }: { estado: EstadoCita }) => (
  <span className="flex items-center gap-1.5">
    <Icono nombre={ICONOS[estado]} className="size-4" />
    <span>{ESTADO_CITA[estado]}</span>
  </span>
);
