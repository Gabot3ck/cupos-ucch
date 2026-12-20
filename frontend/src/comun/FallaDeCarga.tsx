import { esErrorDeApi } from '../api/cliente';
import { Aviso } from './Aviso';
import { Boton } from './Boton';

type Consulta = { readonly error: Error | null; readonly isFetching: boolean; readonly refetch: () => unknown };

/** Una lectura falló: dice por qué. Reintentar solo se ofrece si puede cambiar el resultado. */
export const FallaDeCarga = ({ consulta }: { consulta: Consulta }) => {
  const { error, isFetching, refetch } = consulta;
  const datosInvalidos = esErrorDeApi(error) && error.http >= 400 && error.http < 500;
  return (
    <div className="grid justify-items-start gap-4 py-4">
      <Aviso tipo="error">{error?.message}</Aviso>
      {datosInvalidos ? null : (
        <Boton variante="secundario" disabled={isFetching} onClick={() => void refetch()}>
          Reintentar
        </Boton>
      )}
    </div>
  );
};
