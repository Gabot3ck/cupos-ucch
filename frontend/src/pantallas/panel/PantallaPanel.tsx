import type { Fecha, Panel } from '@cupos/compartido';
import { usarPanel } from '../../api/consultas';
import { diaValido, usarBusqueda } from '../../comun/busqueda';
import { Carga } from '../../comun/Carga';
import { FallaDeCarga } from '../../comun/FallaDeCarga';
import { DIAS_AGENDA, diaCorto } from '../../comun/fechas';
import { Seccion } from '../../comun/Seccion';
import { Selector } from '../../comun/Selector';
import { MOTIVO } from '../../comun/textos';
import { usarTitulo } from '../../comun/titulo';
import { BarraResultado, Barras } from './Graficos';
import { HistorialOfertas } from './HistorialOfertas';

const Dia = ({ nombre, valor, alElegir }: { nombre: string; valor: Fecha; alElegir: (v: string) => void }) => (
  <Selector nombre={nombre} valor={valor} alElegir={alElegir}>
    {DIAS_AGENDA.map((d) => (
      <option key={d} value={d}>
        {diaCorto(d)}
      </option>
    ))}
  </Selector>
);

const Resumen = ({ panel }: { panel: Panel }) => {
  const { liberados, recuperados, enCurso, perdidos, recuperacion } = panel;
  if (recuperacion === null) return <p className="text-xl font-semibold">No hay cupos liberados en estas fechas.</p>;
  return (
    <div className="grid gap-4">
      <div>
        <p className="text-2xl font-semibold text-morado lg:text-3xl">
          {`${recuperados === 1 ? 'Se recuperó' : 'Se recuperaron'} ${recuperados} de ${liberados} cupos (${Math.round(recuperacion * 100)} %)`}
        </p>
        {enCurso > 0 ? <p className="mt-1">{`${enCurso} todavía se ${enCurso === 1 ? 'puede' : 'pueden'} recuperar.`}</p> : null}
      </div>
      <BarraResultado recuperados={recuperados} enCurso={enCurso} perdidos={perdidos} />
    </div>
  );
};

const Motivos = ({ motivosPerdida, motivosCancelacion }: Panel) => (
  <div className="mt-9 grid gap-x-12 gap-y-8 lg:grid-cols-2">
    <Seccion titulo="Por qué se pierden horas" nivel="h2">
      <Barras
        datos={[
          { nombre: 'Inasistencia', valor: motivosPerdida.inasistencias },
          { nombre: 'Cancelación con menos de 60 minutos', valor: motivosPerdida.cancelacionesTardias },
          { nombre: 'Cupo que comenzó sin recuperarse', valor: motivosPerdida.vencidosSinRecuperar },
        ]}
      />
      <p className="mt-3 text-sm text-texto-2">Una inasistencia o una cancelación con menos de 60 minutos no libera un cupo.</p>
    </Seccion>
    <Seccion titulo="Por qué se cancela" nivel="h2">
      <Barras
        datos={(['aviso_paciente', 'salud', 'transporte', 'otro', 'sin_informacion'] as const).map((m) => ({
          nombre: MOTIVO[m],
          valor: motivosCancelacion[m],
        }))}
      />
    </Seccion>
  </div>
);

export const PantallaPanel = () => {
  usarTitulo('Panel');
  const [busqueda, cambiar] = usarBusqueda();
  const desde = diaValido(busqueda.get('desde'));
  const hasta = diaValido(busqueda.get('hasta'));
  const consulta = usarPanel({ desde, hasta });
  const panel = consulta.data;
  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="text-2xl font-semibold">Panel de cupos</h1>
        <div className="flex gap-6">
          <Dia nombre="Desde" valor={desde ?? DIAS_AGENDA[0]!} alElegir={(v) => cambiar({ desde: v })} />
          <Dia nombre="Hasta" valor={hasta ?? DIAS_AGENDA.at(-1)!} alElegir={(v) => cambiar({ hasta: v })} />
        </div>
      </div>
      {panel ? (
        <>
          <Resumen panel={panel} />
          <Motivos {...panel} />
        </>
      ) : consulta.error ? (
        <FallaDeCarga consulta={consulta} />
      ) : (
        <Carga texto="Calculando los cupos…" />
      )}
      <div className="mt-10">
        <HistorialOfertas />
      </div>
    </>
  );
};
