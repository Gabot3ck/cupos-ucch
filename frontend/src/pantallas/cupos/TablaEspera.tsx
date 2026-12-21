import type { CandidatosCupo } from '@cupos/compartido';
import { diaMes, diasEntre, fechaDe } from '../../comun/fechas';
import { Prioridad } from '../../comun/Prioridad';
import { ESTADO_OFERTA } from '../../comun/textos';
import { usarDemo } from '../../demo/contexto';

/** Toda la lista de espera del cupo: primero quienes ya recibieron la oferta y después quienes siguen. */
export const TablaEspera = ({ datos }: { datos: CandidatosCupo }) => {
  const hoy = fechaDe(usarDemo().ahora);
  const { cupo, elegibles, saltados, ofertas } = datos;
  // La API entrega primero la oferta más reciente; la tabla sigue el orden en que se ofreció.
  const ofrecidos = ofertas.toReversed().flatMap((o) => {
    const persona = saltados.find((p) => p.motivo === 'ya_ofrecido' && p.pacienteId === o.pacienteId);
    return persona ? [{ ...persona, dias: diasEntre(persona.fechaIngreso, hoy), oferta: ESTADO_OFERTA[o.estado] }] : [];
  });
  const avisoDe = (p: CandidatosCupo['elegibles'][number]) => {
    if (p.otraOfertaAbierta) return 'Tiene otra oferta abierta';
    if (p.respondioEseDia === null) return '';
    const { respuesta, inicio } = p.respondioEseDia;
    return `${respuesta === 'rechaza' ? 'Rechazó' : 'No contestó por'} el de las ${inicio.slice(11, 16)}`;
  };
  const siguen = elegibles.map((p) => ({ ...p, dias: p.diasEsperando, oferta: avisoDe(p) }));
  const filas = [...ofrecidos, ...siguen];
  const actual = cupo.ofertaAbierta?.pacienteId ?? (cupo.estado === 'libre' ? elegibles[0]?.pacienteId : undefined);
  if (filas.length === 0) return null;
  return (
    <table className="w-full border-collapse text-left">
      <caption className="pb-1 text-left text-lg font-semibold">Lista de espera de {cupo.especialidad}</caption>
      <thead>
        <tr className="border-b-2 border-morado text-sm [&>th]:px-1 [&>th]:py-2 sm:[&>th]:px-2 [&>th]:font-semibold">
          <th scope="col">Orden</th>
          <th scope="col">Persona</th>
          <th scope="col">Prioridad</th>
          <th scope="col" className="max-sm:hidden">
            Espera desde
          </th>
          <th scope="col">Días</th>
          <th scope="col">Oferta</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((p, i) => (
          <tr
            key={p.pacienteId}
            aria-current={p.pacienteId === actual ? 'true' : undefined}
            className={`border-b border-gris-3 tabular-nums aria-[current=true]:bg-halo aria-[current=true]:font-semibold [&>td]:px-1 [&>td]:py-2 sm:[&>td]:px-2 ${i < ofrecidos.length && p.pacienteId !== actual ? 'text-texto-2' : ''}`}
          >
            <td>{i + 1}</td>
            <td className="whitespace-nowrap">{p.pacienteId}</td>
            <td>
              <Prioridad nivel={p.prioridad} />
            </td>
            <td className="max-sm:hidden">{diaMes(p.fechaIngreso)}</td>
            <td>{p.dias}</td>
            <td>{p.oferta}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
