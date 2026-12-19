import type { OfertaHistorial } from '@cupos/compartido';
import { usarCatalogos } from '../../api/consultas';
import { diaCorto, hora } from '../../comun/fechas';
import { Seccion } from '../../comun/Seccion';
import { ESTADO_OFERTA } from '../../comun/textos';

/** Registro permanente de las ofertas del cupo. */
export const Registro = ({ ofertas }: { ofertas: readonly OfertaHistorial[] }) => {
  const secretarias = usarCatalogos().data?.secretarias;
  const nombre = (id: string) => secretarias?.find((s) => s.id === id)?.nombre ?? id;
  return (
    <Seccion titulo="Ofertas de este cupo">
      {ofertas.length === 0 ? (
        <p className="text-texto-2">Aún no se ofrece a nadie. Cada oferta queda registrada de forma permanente.</p>
      ) : (
        <ol>
          {ofertas.map((o) => {
            const cuando = o.respondidaSim ?? o.creadaSim;
            return (
              <li key={o.ofertaId} className="flex flex-wrap justify-between gap-x-4 border-b border-gris-3 py-2">
                <span>
                  <b className="font-semibold">{o.pacienteId}</b> {ESTADO_OFERTA[o.estado]}
                </span>
                <span className="text-sm text-texto-2">{` ${nombre(o.respondidaPor ?? o.secretariaId)}, ${diaCorto(cuando)}, ${hora(cuando)}`}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Seccion>
  );
};
