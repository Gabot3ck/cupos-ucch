import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import type { Respuesta, RespuestaRegistrada } from '@cupos/compartido';
import { esErrorDeApi } from '../../api/cliente';
import { usarCandidatos, usarCupos, usarOfrecer, usarResponder } from '../../api/consultas';
import { Aviso } from '../../comun/Aviso';
import { Carga } from '../../comun/Carga';
import { FallaDeCarga } from '../../comun/FallaDeCarga';
import { diaCorto, diaLargo, hora } from '../../comun/fechas';
import { ESTADO_OFERTA } from '../../comun/textos';
import { usarTitulo } from '../../comun/titulo';
import { ListaCupos } from './ListaCupos';
import { Registro } from './Registro';
import { Saltados } from './Saltados';
import { TablaEspera } from './TablaEspera';
import { Turno } from './Turno';

const resumen = ({ oferta, siguienteOferta, citaCreada }: RespuestaRegistrada): string => {
  const hecho = `${oferta.pacienteId} ${ESTADO_OFERTA[oferta.estado].toLowerCase()}.`;
  if (citaCreada) return `${hecho} Se creó la cita ${citaCreada}.`;
  return siguienteOferta ? `${hecho} El cupo pasa a ${siguienteOferta.pacienteId}.` : hecho;
};

const Ficha = ({ cupoId }: { cupoId: string }) => {
  const consulta = usarCandidatos(cupoId);
  const ofrecer = usarOfrecer();
  const responder = usarResponder();
  const [mensaje, setMensaje] = useState('');
  const datos = consulta.data;

  if (!datos) {
    if (esErrorDeApi(consulta.error) && consulta.error.codigo === 'CUPO_NO_EXISTE') {
      return (
        <div className="grid justify-items-start gap-2">
          <Aviso tipo="error">{consulta.error.message}</Aviso>
          <Link to="/cupos" className="inline-flex min-h-11 items-center font-semibold text-morado underline underline-offset-4">
            Ver todos los cupos
          </Link>
        </div>
      );
    }
    return consulta.error ? <FallaDeCarga consulta={consulta} /> : <Carga texto="Buscando a quién corresponde…" />;
  }

  const alOfrecer = (pacienteEsperado: string) => {
    setMensaje('');
    responder.reset();
    ofrecer.mutate(
      { cupoId, pacienteEsperado },
      { onSuccess: ({ oferta }) => setMensaje(`Oferta registrada para ${oferta.pacienteId}.`) },
    );
  };
  const alResponder = (ofertaId: string, respuesta: Respuesta) => {
    setMensaje('');
    ofrecer.reset();
    responder.mutate({ ofertaId, respuesta }, { onSuccess: (r) => setMensaje(resumen(r)) });
  };
  const { cupo } = datos;
  const error = ofrecer.error ?? responder.error;
  return (
    <article>
      <h2 className="text-xl font-semibold lg:text-2xl">{`${cupo.especialidad}, ${diaLargo(cupo.inicio)} a las ${hora(cupo.inicio)}`}</h2>
      <p className="mt-1 text-texto-2">
        {`Box ${cupo.box}, ${cupo.profesionalId}. Liberado el ${diaCorto(cupo.liberadoEn)} a las ${hora(cupo.liberadoEn)}.`}
      </p>
      <Turno datos={datos} ocupado={ofrecer.isPending || responder.isPending} alOfrecer={alOfrecer} alResponder={alResponder} />
      {error ? <Aviso tipo="error">{error.message}</Aviso> : null}
      <p role="status" className={mensaje ? 'border-l-4 border-azul bg-halo px-4 py-3 font-medium' : 'sr-only'}>
        {mensaje}
      </p>
      <div className="mt-6">
        <TablaEspera datos={datos} />
      </div>
      <div className="mt-7 grid gap-7 lg:grid-cols-2">
        <Saltados saltados={datos.saltados} />
        <Registro ofertas={datos.ofertas} />
      </div>
    </article>
  );
};

export const PantallaCupos = () => {
  usarTitulo('Cupos');
  const { cupoId } = useParams();
  const consulta = usarCupos();
  const cupos = consulta.data?.cupos;

  const porRecuperar = cupos?.find((c) => c.estado === 'libre' || c.estado === 'en_oferta') ?? cupos?.[0];
  // Se fija el cupo en la dirección, para que al recuperarlo la pantalla no salte a otro.
  if (!cupoId && porRecuperar) return <Navigate to={`/cupos/${porRecuperar.cupoId}`} replace />;

  const lista = () => {
    if (!cupos) return consulta.error ? <FallaDeCarga consulta={consulta} /> : <Carga texto="Cargando cupos…" />;
    if (cupos.length === 0) return <p>No hay cupos liberados. Aparecen aquí al cancelar una cita con 60 minutos o más.</p>;
    return <ListaCupos cupos={cupos} elegido={cupoId ?? ''} />;
  };
  return (
    <div className={cupoId ? 'grid gap-x-8 gap-y-5 lg:grid-cols-[300px_minmax(0,1fr)]' : ''}>
      <div className="min-w-0">
        <h1 className="mb-3 text-2xl font-semibold">Cupos liberados</h1>
        {lista()}
      </div>
      {cupoId ? (
        <div className="min-w-0">
          <Ficha key={cupoId} cupoId={cupoId} />
        </div>
      ) : null}
    </div>
  );
};
