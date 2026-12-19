import { Aviso } from './Aviso';
import { Boton } from './Boton';

type Consulta = { readonly error: Error | null; readonly isFetching: boolean; readonly refetch: () => unknown };

/** Una lectura falló: dice por qué y permite reintentar sin salir de la vista. */
export const FallaDeCarga = ({ consulta }: { consulta: Consulta }) => (
  <div className="grid justify-items-start gap-4 py-4">
    <Aviso tipo="error">{consulta.error?.message}</Aviso>
    <Boton variante="secundario" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>
      Reintentar
    </Boton>
  </div>
);
