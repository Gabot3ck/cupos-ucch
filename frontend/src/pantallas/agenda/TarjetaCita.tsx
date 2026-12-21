import { useRef } from 'react';
import type { CitaAgenda } from '@cupos/compartido';
import { Estado } from '../../comun/Estado';
import { hora } from '../../comun/fechas';
import { Icono } from '../../comun/Icono';
import { ACCION } from '../../comun/textos';
import { accionesDirectas, usarAccionCita } from './acciones';
import type { CitaElegida } from './DialogoCita';

type Props = {
  readonly cita: CitaAgenda;
  /** En la lista por hora, la tarjeta dice también el box y el profesional. */
  readonly conBox?: boolean;
  readonly alElegir: (elegida: CitaElegida) => void;
  readonly alTerminar: (cita: CitaAgenda) => void;
};

const BOTON = 'min-h-11 rounded border border-morado bg-white text-sm font-semibold text-morado hover:bg-halo disabled:border-linea disabled:text-texto-2';

export const TarjetaCita = ({ cita, conBox = false, alElegir, alTerminar }: Props) => {
  const ref = useRef<HTMLElement>(null);
  const { enviar, ocupado, error } = usarAccionCita();
  const [principal, ...otras] = accionesDirectas(cita);
  const cancelable = cita.acciones.includes('cancelada');
  const cerrada = cita.acciones.length === 0;
  const a = <span className="sr-only">a {cita.pacienteId}</span>;

  const registrar = () => {
    if (!principal) return;
    enviar(cita.citaId, principal, (nueva) => {
      alTerminar(nueva);
      // El botón usado ya no existe: el foco sigue en la misma cita, si nadie lo movió.
      if (document.activeElement === document.body) ref.current?.focus();
    });
  };

  return (
    <article
      ref={ref}
      tabIndex={-1}
      aria-label={`${cita.pacienteId}, ${hora(cita.inicio)}, box ${cita.box}`}
      className={`grid grow content-start gap-1 rounded border p-1.5 text-sm ${cerrada ? 'border-transparent bg-gris text-texto-2' : 'border-azul bg-white'}`}
    >
      <p className="text-base font-semibold text-texto tabular-nums">{cita.pacienteId}</p>
      {conBox ? (
        <p className="text-texto-2">
          {`Box ${cita.box}, ${cita.profesionalId}`}
          <span className="block">{cita.especialidad}</span>
        </p>
      ) : null}
      <Estado estado={cita.estado} />
      {cita.cupoOrigenId && cita.estado !== 'cancelada' ? <p className="font-semibold text-morado">Cupo recuperado</p> : null}
      {cerrada ? null : (
        <div className="mt-1 flex gap-1">
          {principal ? (
            <button type="button" disabled={ocupado} onClick={registrar} className={`min-w-0 grow px-0.5 ${BOTON}`}>
              {ACCION[principal]}{' '}
              {a}
            </button>
          ) : null}
          {principal && (otras.length > 0 || cancelable) ? (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => alElegir({ cita, otras, cancelable })}
              className={`w-11 shrink-0 ${BOTON}`}
            >
              <Icono nombre="mas" className="mx-auto size-5" />
              <span className="sr-only">Más acciones para {cita.pacienteId}</span>
            </button>
          ) : null}
          {!principal && cancelable ? (
            <button type="button" onClick={() => alElegir({ cita, otras, cancelable })} className={`grow px-2 ${BOTON}`}>
              {ACCION.cancelada}{' '}
              {a}
            </button>
          ) : null}
        </div>
      )}
      {/* El riesgo sirve para anticipar: en una cita que ya pasó o se canceló no hay nada que hacer. */}
      {cita.riesgo.enRiesgo && (cita.estado === 'agendada' || cita.estado === 'confirmada') ? (
        <p className="mt-1 flex items-start gap-1.5 font-semibold text-morado">
          <Icono nombre="alerta" className="mt-0.5 size-4" />
          <span>Riesgo de inasistencia</span>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="border-l-4 border-morado pl-2 font-medium text-texto">
          {error.message}
        </p>
      ) : null}
    </article>
  );
};
