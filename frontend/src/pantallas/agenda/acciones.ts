import type { Accion, CitaAgenda } from '@cupos/compartido';
import { usarCambiarEstado, usarLlegada } from '../../api/consultas';

/** Acciones de un solo paso; cancelar pide además un motivo. */
export type AccionDirecta = Exclude<Accion, 'agendada' | 'cancelada'>;

// La llegada va primero: es lo que se registra con la persona al frente.
const ORDEN: readonly AccionDirecta[] = ['llego', 'atendida', 'confirmada', 'confirmar_y_llegar', 'no_asistio'];

/** Las acciones que permite la API, de la más frecuente a la menos frecuente. */
export const accionesDirectas = (cita: CitaAgenda): readonly AccionDirecta[] => ORDEN.filter((a) => cita.acciones.includes(a));

export const usarAccionCita = () => {
  const cambiar = usarCambiarEstado();
  const llegada = usarLlegada();
  const enviar = (citaId: string, accion: AccionDirecta, alTerminar: (cita: CitaAgenda) => void) => {
    const opciones = { onSuccess: ({ cita }: { cita: CitaAgenda }) => alTerminar(cita) };
    cambiar.reset();
    llegada.reset();
    if (accion === 'confirmar_y_llegar') llegada.mutate({ citaId }, opciones);
    else cambiar.mutate({ citaId, estado: accion }, opciones);
  };
  return { enviar, ocupado: cambiar.isPending || llegada.isPending, error: cambiar.error ?? llegada.error };
};
