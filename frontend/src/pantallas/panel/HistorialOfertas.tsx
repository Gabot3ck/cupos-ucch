import { useState } from 'react';
import { Link } from 'react-router';
import type { FiltroOfertas, Respuesta } from '@cupos/compartido';
import { usarCatalogos, usarCupos, usarOfertas } from '../../api/consultas';
import { Carga } from '../../comun/Carga';
import { FallaDeCarga } from '../../comun/FallaDeCarga';
import { diaCorto, hora } from '../../comun/fechas';
import { Seccion } from '../../comun/Seccion';
import { Selector } from '../../comun/Selector';
import { ESTADO_OFERTA } from '../../comun/textos';

const RESPUESTAS: readonly Respuesta[] = ['acepta', 'rechaza', 'no_contesta'];

/** Registro permanente de a quién se ofreció cada cupo. */
export const HistorialOfertas = () => {
  const [filtro, setFiltro] = useState<FiltroOfertas>({});
  const consulta = usarOfertas(filtro);
  const todas = usarOfertas({}).data?.ofertas ?? [];
  const cupos = usarCupos().data?.cupos ?? [];
  const secretarias = usarCatalogos().data?.secretarias;

  const nombreCupo = (id: string) => {
    const c = cupos.find((x) => x.cupoId === id);
    return c ? `${diaCorto(c.inicio)}, ${hora(c.inicio)}, ${c.especialidad}` : id;
  };
  const filtrar = (cambio: FiltroOfertas) => setFiltro((previo) => ({ ...previo, ...cambio }));
  const personas = [...new Set(todas.map((o) => o.pacienteId))].toSorted();
  const cuposConOferta = [...new Set(todas.map((o) => o.cupoId))].toSorted();

  const contenido = () => {
    const ofertas = consulta.data?.ofertas;
    if (!ofertas) return consulta.error ? <FallaDeCarga consulta={consulta} /> : <Carga texto="Cargando ofertas…" />;
    if (ofertas.length === 0) {
      return <p className="py-3">{Object.values(filtro).some(Boolean) ? 'Sin ofertas con estos filtros.' : 'Aún no hay ofertas. Se registran al ofrecer un cupo.'}</p>;
    }
    return (
      <table className="w-full border-collapse text-left text-sm sm:text-base">
        <thead>
          <tr className="border-b-2 border-morado text-sm [&>th]:px-1 [&>th]:py-2 [&>th]:font-semibold sm:[&>th]:px-2">
            <th scope="col">Cupo</th>
            <th scope="col">Persona</th>
            <th scope="col">Respuesta</th>
            <th scope="col" className="max-md:hidden">
              Ofrecido
            </th>
            <th scope="col" className="max-md:hidden">
              Secretaria
            </th>
          </tr>
        </thead>
        <tbody>
          {ofertas.map((o) => (
            <tr key={o.ofertaId} className="border-b border-gris-3 tabular-nums [&>td]:px-1 [&>td]:py-1 sm:[&>td]:px-2">
              <td>
                <Link to={`/cupos/${o.cupoId}`} className="inline-flex min-h-11 items-center text-morado underline underline-offset-4">
                  {nombreCupo(o.cupoId)}
                </Link>
              </td>
              <td className="whitespace-nowrap">{o.pacienteId}</td>
              <td>{ESTADO_OFERTA[o.estado]}</td>
              <td className="max-md:hidden">{`${diaCorto(o.creadaSim)}, ${hora(o.creadaSim)}`}</td>
              <td className="max-md:hidden">{secretarias?.find((s) => s.id === o.secretariaId)?.nombre ?? o.secretariaId}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <Seccion titulo="Historial de ofertas" nivel="h2">
      {todas.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-x-6 gap-y-3">
          <Selector nombre="Cupo" vacio="Todos" valor={filtro.cupoId ?? ''} alElegir={(v) => filtrar({ cupoId: v })}>
            {cuposConOferta.map((id) => (
              <option key={id} value={id}>
                {nombreCupo(id)}
              </option>
            ))}
          </Selector>
          <Selector nombre="Persona" vacio="Todas" valor={filtro.pacienteId ?? ''} alElegir={(v) => filtrar({ pacienteId: v })}>
            {personas.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </Selector>
          <Selector
            nombre="Respuesta"
            vacio="Todas"
            valor={filtro.respuesta ?? ''}
            alElegir={(v) => filtrar({ respuesta: RESPUESTAS.find((r) => r === v) })}
          >
            {RESPUESTAS.map((r) => (
              <option key={r} value={r}>
                {ESTADO_OFERTA[r]}
              </option>
            ))}
          </Selector>
        </div>
      ) : null}
      {contenido()}
    </Seccion>
  );
};
