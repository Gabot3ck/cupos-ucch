import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { CitaAgenda, MotivoCancelacion } from '@cupos/compartido';
import { usarCambiarEstado } from '../../api/consultas';
import { Aviso } from '../../comun/Aviso';
import { Boton } from '../../comun/Boton';
import { Dialogo } from '../../comun/Dialogo';
import { hora } from '../../comun/fechas';
import { ACCION, MOTIVO } from '../../comun/textos';
import { usarAccionCita, type AccionDirecta } from './acciones';

const MOTIVOS: readonly MotivoCancelacion[] = ['aviso_paciente', 'salud', 'transporte', 'otro'];

type DatosCita = Pick<CitaAgenda, 'citaId' | 'pacienteId' | 'inicio'>;

const Cancelar = ({ cita }: { cita: DatosCita }) => {
  const cancelar = usarCambiarEstado();
  const [faltaMotivo, setFaltaMotivo] = useState(false);
  if (cancelar.data) {
    const { cupoLiberado, cupoId } = cancelar.data;
    return cupoLiberado && cupoId ? (
      <div className="grid gap-4">
        <Aviso tipo="exito">
          <p className="font-semibold">Cupo liberado</p>
          <p>La cita quedó cancelada y la hora se puede ofrecer a la lista de espera.</p>
        </Aviso>
        <Link
          to={`/cupos/${cupoId}`}
          className="inline-flex min-h-11 items-center justify-self-start rounded bg-morado px-5 font-semibold text-white hover:bg-morado-2"
        >
          Ofrecer el cupo
        </Link>
      </div>
    ) : (
      <Aviso tipo="exito">La cita se canceló con menos de 60 minutos: no se libera el cupo.</Aviso>
    );
  }
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const motivo = new FormData(e.currentTarget).get('motivo') as MotivoCancelacion | null;
    setFaltaMotivo(motivo === null);
    if (motivo) cancelar.mutate({ citaId: cita.citaId, estado: 'cancelada', motivo });
  };
  return (
    <form onSubmit={enviar} className="grid gap-4">
      <fieldset>
        <legend className="mb-1 font-semibold">Motivo de la cancelación</legend>
        <div className="grid sm:grid-cols-2">
          {MOTIVOS.map((m) => (
            <label key={m} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="motivo" value={m} onChange={() => setFaltaMotivo(false)} className="size-5 accent-morado" />
              {MOTIVO[m]}
            </label>
          ))}
        </div>
      </fieldset>
      {faltaMotivo ? <Aviso tipo="error">Elige el motivo de la cancelación.</Aviso> : null}
      {cancelar.error ? <Aviso tipo="error">{cancelar.error.message}</Aviso> : null}
      <Boton type="submit" disabled={cancelar.isPending} className="justify-self-start">
        Cancelar la cita
      </Boton>
    </form>
  );
};

const OtrasAcciones = ({ cita, otras, alTerminar }: { cita: DatosCita; otras: readonly AccionDirecta[]; alTerminar: (c: CitaAgenda) => void }) => {
  const { enviar, ocupado, error } = usarAccionCita();
  return (
    <div className="mb-5 grid gap-3 border-b border-linea pb-5">
      <div className="flex flex-wrap gap-3">
        {otras.map((a) => (
          <Boton key={a} variante="secundario" disabled={ocupado} onClick={() => enviar(cita.citaId, a, alTerminar)}>
            {ACCION[a]}
          </Boton>
        ))}
      </div>
      {error ? <Aviso tipo="error">{error.message}</Aviso> : null}
    </div>
  );
};

export type CitaElegida = { readonly cita: DatosCita; readonly otras: readonly AccionDirecta[]; readonly cancelable: boolean };

type Props = { readonly elegida: CitaElegida | null; readonly alCerrar: () => void; readonly alTerminar: (c: CitaAgenda) => void };

/** Acciones menos frecuentes de una cita, y su cancelación con motivo. */
export const DialogoCita = ({ elegida, alCerrar, alTerminar }: Props) => (
  <Dialogo titulo={elegida ? `Cita de ${elegida.cita.pacienteId}, ${hora(elegida.cita.inicio)}` : ''} abierto={elegida !== null} alCerrar={alCerrar}>
    {elegida ? (
      <>
        {elegida.otras.length > 0 ? <OtrasAcciones cita={elegida.cita} otras={elegida.otras} alTerminar={alTerminar} /> : null}
        {elegida.cancelable ? <Cancelar cita={elegida.cita} /> : null}
      </>
    ) : null}
  </Dialogo>
);
