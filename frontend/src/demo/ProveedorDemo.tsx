import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DemoCreada } from '@cupos/compartido';
import { esErrorDeApi, pedir } from '../api/cliente';
import { opcionesReloj } from '../api/consultas';
import { Aviso } from '../comun/Aviso';
import { Boton } from '../comun/Boton';
import { Carga } from '../comun/Carga';
import { guardarDemo, guardarSecretaria, leerDemo, leerSecretaria } from './almacen';
import { ContextoDemo } from './contexto';

export const CLAVE_SESION = ['sesion'] as const;
const PRIMERA_SECRETARIA = 'SEC-01';

const crearDemo = async (): Promise<string> => {
  const { demoId } = await pedir<DemoCreada>('/demos', { metodo: 'POST' });
  guardarDemo(demoId);
  return demoId;
};

const faltaLaDemo = (e: unknown): boolean => esErrorDeApi(e) && (e.codigo === 'DEMO_NO_EXISTE' || e.codigo === 'DEMO_INVALIDA');

const PantallaSola = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-5 p-6">{children}</main>
);

/** Da a la aplicación una demo lista para usar: la recordada o una nueva. */
export const ProveedorDemo = ({ children }: { children: ReactNode }) => {
  const cliente = useQueryClient();
  const [secretariaId, setSecretariaId] = useState(() => leerSecretaria() ?? PRIMERA_SECRETARIA);
  const sesion = useQuery({
    queryKey: CLAVE_SESION,
    queryFn: async () => leerDemo() ?? (await crearDemo()),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const demoId = sesion.data;
  const reloj = useQuery(opcionesReloj(demoId));
  const ahora = reloj.data?.ahora;

  const empezarDeNuevo = useCallback(async () => {
    const nueva = await crearDemo();
    cliente.setQueryData(CLAVE_SESION, nueva);
  }, [cliente]);
  const elegirSecretaria = useCallback((id: string) => {
    guardarSecretaria(id);
    setSecretariaId(id);
  }, []);
  const reemplazo = useMutation({ mutationFn: empezarDeNuevo });

  const demo = useMemo(
    () => (demoId && ahora ? { demoId, ahora, secretariaId, elegirSecretaria, empezarDeNuevo } : null),
    [demoId, ahora, secretariaId, elegirSecretaria, empezarDeNuevo],
  );

  if (faltaLaDemo(reloj.error)) {
    return (
      <PantallaSola>
        <h1 className="text-2xl font-semibold">Esta demo no existe</h1>
        <p>El enlace puede estar incompleto, o la demo ya no está disponible. Puedes empezar otra con los datos originales.</p>
        {reemplazo.error ? <Aviso tipo="error">{reemplazo.error.message}</Aviso> : null}
        <Boton disabled={reemplazo.isPending} onClick={() => reemplazo.mutate()}>
          Empezar una demo nueva
        </Boton>
      </PantallaSola>
    );
  }
  if (demo) return <ContextoDemo value={demo}>{children}</ContextoDemo>;

  const error = sesion.error ?? reloj.error;
  if (error) {
    return (
      <PantallaSola>
        <h1 className="text-2xl font-semibold">No se pudo abrir la demo</h1>
        <Aviso tipo="error">{error.message}</Aviso>
        <Boton
          disabled={sesion.isFetching || reloj.isFetching}
          onClick={() => void (sesion.error ? sesion.refetch() : reloj.refetch())}
        >
          Reintentar
        </Boton>
      </PantallaSola>
    );
  }
  return (
    <PantallaSola>
      <Carga texto="Preparando la demo…" />
    </PantallaSola>
  );
};
