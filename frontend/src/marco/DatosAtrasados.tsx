import { useCallback, useSyncExternalStore } from 'react';
import { useQueryClient, type Query } from '@tanstack/react-query';
import { Aviso } from '../comun/Aviso';
import { Boton } from '../comun/Boton';

/** La vista tiene datos, pero la última actualización falló. Sin datos, avisa la propia vista. */
const atrasada = (q: Query): boolean => q.isActive() && q.state.status === 'error' && q.state.data !== undefined;

export const DatosAtrasados = () => {
  const cliente = useQueryClient();
  const suscribir = useCallback((avisar: () => void) => cliente.getQueryCache().subscribe(avisar), [cliente]);
  const hay = useSyncExternalStore(suscribir, () => cliente.getQueryCache().getAll().some(atrasada));
  if (!hay) return null;
  return (
    <div className="mb-5">
      <Aviso tipo="error">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>No se pudieron actualizar los datos. Lo que ves puede estar desactualizado.</p>
          <Boton variante="secundario" onClick={() => void cliente.refetchQueries({ predicate: atrasada })}>
            Reintentar
          </Boton>
        </div>
      </Aviso>
    </div>
  );
};
