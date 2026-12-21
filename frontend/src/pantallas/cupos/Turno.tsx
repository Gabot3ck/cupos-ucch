import type { ReactNode } from 'react';
import type { CandidatosCupo, Respuesta } from '@cupos/compartido';
import { Boton } from '../../comun/Boton';
import { diaMes } from '../../comun/fechas';
import { Icono } from '../../comun/Icono';
import { ESTADO_OFERTA } from '../../comun/textos';

type Props = {
  readonly datos: CandidatosCupo;
  readonly ocupado: boolean;
  readonly alOfrecer: (pacienteId: string) => void;
  readonly alResponder: (ofertaId: string, respuesta: Respuesta) => void;
};

const Persona = ({ titulo, id, children }: { titulo: string; id: string; children: ReactNode }) => (
  <div>
    <p>{titulo}</p>
    <p className="text-3xl leading-tight font-bold tabular-nums">{id}</p>
    <div className="mt-1.5 grid gap-1">{children}</div>
  </div>
);

const contenido = ({ datos, ocupado, alOfrecer, alResponder }: Props): ReactNode => {
  const { cupo, elegibles, saltados, explicacion, ofertas } = datos;
  const abierta = cupo.ofertaAbierta;
  if (abierta) {
    // La explicación de la API ya habla de la persona siguiente: aquí se muestran los datos de esta.
    const persona = saltados.find((p) => p.pacienteId === abierta.pacienteId);
    const respuestas: readonly Respuesta[] = cupo.estado === 'vencido' ? ['rechaza', 'no_contesta'] : ['acepta', 'rechaza', 'no_contesta'];
    return (
      <>
        <Persona titulo="Oferta abierta para" id={abierta.pacienteId}>
          {persona ? <p>{`Prioridad ${persona.prioridad}, espera desde el ${diaMes(persona.fechaIngreso)}.`}</p> : null}
          <p>{cupo.estado === 'vencido' ? 'El cupo ya comenzó: solo queda cerrar la oferta.' : 'Llama a la persona y registra qué respondió.'}</p>
        </Persona>
        <div className="grid gap-2.5 sm:flex sm:flex-wrap">
          {respuestas.map((r, i) => (
            <Boton key={r} variante={i === 0 ? 'claro' : 'contorno'} disabled={ocupado} onClick={() => alResponder(abierta.ofertaId, r)}>
              {ESTADO_OFERTA[r]}
            </Boton>
          ))}
        </div>
      </>
    );
  }
  if (cupo.estado === 'recuperado') {
    const acepto = ofertas.find((o) => o.estado === 'acepta');
    return (
      <p className="flex items-center gap-3 text-lg font-semibold">
        <Icono nombre="listo" className="size-7" />
        {/* No dice que la cita siga vigente: se pudo cancelar después. */}
        {acepto ? `${acepto.pacienteId} aceptó este cupo.` : 'Cupo recuperado.'}
      </p>
    );
  }
  const primero = elegibles[0];
  if (cupo.estado === 'vencido') return <p className="text-lg font-semibold">El cupo ya comenzó: no admite ofertas nuevas.</p>;
  if (cupo.estado === 'sin_candidatos' || !primero) {
    return <p className="text-lg font-semibold">No queda nadie en la lista de espera para este cupo.</p>;
  }
  return (
    <>
      <Persona titulo="Corresponde ofrecer a" id={primero.pacienteId}>
        <p>{explicacion}</p>
        {primero.otraOfertaAbierta ? (
          <p className="flex items-center gap-2 font-semibold">
            <Icono nombre="alerta" />
            <span>Tiene otra oferta abierta</span>
          </p>
        ) : null}
        {primero.respondioEseDia ? (
          <p className="flex items-center gap-2 font-semibold">
            <Icono nombre="alerta" />
            <span>
              {primero.respondioEseDia.respuesta === 'rechaza' ? 'Ese día rechazó el cupo' : 'Ese día no contestó por el cupo'} de las{' '}
              {primero.respondioEseDia.inicio.slice(11, 16)}
            </span>
          </p>
        ) : null}
      </Persona>
      <Boton variante="claro" disabled={ocupado} onClick={() => alOfrecer(primero.pacienteId)}>
        Ofrecer cupo
      </Boton>
    </>
  );
};

/** Banda principal: a quién corresponde el cupo y qué se puede hacer ahora. */
export const Turno = (props: Props) => (
  <section
    aria-label="A quién corresponde"
    className="my-4 grid items-center gap-x-8 gap-y-4 rounded-lg bg-morado p-5 text-white [&_:focus-visible]:outline-white lg:grid-cols-[1fr_auto] lg:px-7"
  >
    {contenido(props)}
  </section>
);
