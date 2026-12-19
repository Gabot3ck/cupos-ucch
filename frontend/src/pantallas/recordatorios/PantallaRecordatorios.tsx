import { useState } from 'react';
import type { Recordatorio } from '@cupos/compartido';
import { usarRecordatorios } from '../../api/consultas';
import { Aviso } from '../../comun/Aviso';
import { Boton } from '../../comun/Boton';
import { diaValido, usarBusqueda } from '../../comun/busqueda';
import { Carga } from '../../comun/Carga';
import { Estado } from '../../comun/Estado';
import { FallaDeCarga } from '../../comun/FallaDeCarga';
import { diaLargo, fechaDe, hora } from '../../comun/fechas';
import { Icono } from '../../comun/Icono';
import { SelectorDia } from '../../comun/SelectorDia';
import { ESTADO_CITA } from '../../comun/textos';
import { usarTitulo } from '../../comun/titulo';
import { usarDemo } from '../../demo/contexto';
import { usarAccionCita } from '../agenda/acciones';
import { DialogoCita } from '../agenda/DialogoCita';

type PropsFila = {
  readonly orden: number;
  readonly cita: Recordatorio;
  readonly alCancelar: () => void;
  readonly alConfirmar: (mensaje: string) => void;
};

const Fila = ({ orden, cita, alCancelar, alConfirmar }: PropsFila) => {
  const { enviar, ocupado, error } = usarAccionCita();
  const para = <span className="sr-only">a {cita.pacienteId}</span>;
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3 border-b border-gris-3 py-4 md:grid-cols-[2rem_minmax(0,1fr)_auto]">
      <span aria-hidden="true" className="self-start text-xl font-semibold text-morado tabular-nums">
        {orden}
      </span>
      <div className="grid gap-1">
        <p className="flex flex-wrap items-center gap-x-4">
          <b className="text-lg font-semibold tabular-nums">{cita.pacienteId}</b>
          <Estado estado={cita.estado} />
        </p>
        <p className="text-texto-2">{`${hora(cita.inicio)}, box ${cita.box}, ${cita.profesionalId}, ${cita.especialidad}`}</p>
        <p className={`flex items-start gap-2 ${cita.enRiesgo ? 'font-semibold text-morado' : ''}`}>
          {cita.enRiesgo ? <Icono nombre="alerta" className="mt-0.5 size-5" /> : null}
          <span>{cita.motivo}</span>
        </p>
      </div>
      <div className="flex flex-wrap gap-3 max-md:col-start-2">
        {cita.estado === 'agendada' ? (
          <Boton
            disabled={ocupado}
            onClick={() => enviar(cita.citaId, 'confirmada', (c) => alConfirmar(`${c.pacienteId}: ${ESTADO_CITA[c.estado]}`))}
          >
            <span>Confirmar {para}</span>
          </Boton>
        ) : null}
        <Boton variante="secundario" disabled={ocupado} onClick={alCancelar}>
          <span>Cancelar {para}</span>
        </Boton>
      </div>
      {error ? (
        <div className="col-start-2 md:col-end-4">
          <Aviso tipo="error">{error.message}</Aviso>
        </div>
      ) : null}
    </li>
  );
};

export const PantallaRecordatorios = () => {
  usarTitulo('Recordatorios');
  const { ahora } = usarDemo();
  const [busqueda, cambiar] = usarBusqueda();
  const fecha = diaValido(busqueda.get('fecha')) ?? fechaDe(ahora);
  const consulta = usarRecordatorios(fecha);
  const [porCancelar, setPorCancelar] = useState<Recordatorio | null>(null);
  const [mensaje, setMensaje] = useState('');

  const contenido = () => {
    const citas = consulta.data?.recordatorios;
    if (!citas) return consulta.error ? <FallaDeCarga consulta={consulta} /> : <Carga texto="Ordenando recordatorios…" />;
    if (citas.length === 0) return <p>No quedan citas por recordar este día.</p>;
    return (
      <ol aria-label="Personas por recordar, en orden" className="border-t-2 border-morado">
        {citas.map((cita, i) => (
          <Fila key={cita.citaId} orden={i + 1} cita={cita} alCancelar={() => setPorCancelar(cita)} alConfirmar={setMensaje} />
        ))}
      </ol>
    );
  };
  return (
    <>
      <h1 className="text-2xl font-semibold">Recordatorios del {diaLargo(fecha)}</h1>
      <p className="mt-1 text-texto-2">Primero, quienes tienen más riesgo de no asistir y aún no confirman.</p>
      <div className="mt-4 mb-6">
        <SelectorDia fecha={fecha} alElegir={(dia) => cambiar({ fecha: dia })} />
      </div>
      <p role="status" className="sr-only">
        {mensaje}
      </p>
      {contenido()}
      <DialogoCita
        elegida={porCancelar ? { cita: porCancelar, otras: [], cancelable: true } : null}
        alCerrar={() => setPorCancelar(null)}
        alTerminar={() => setPorCancelar(null)}
      />
    </>
  );
};
