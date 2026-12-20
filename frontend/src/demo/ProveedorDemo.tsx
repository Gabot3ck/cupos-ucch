import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DemoCreada } from '@cupos/compartido';
import { pedir } from '../api/cliente';
import { opcionesReloj, usarCatalogos } from '../api/consultas';
import { Aviso } from '../comun/Aviso';
import { Boton } from '../comun/Boton';
import { Carga } from '../comun/Carga';
import { guardarDemo, guardarSecretaria, leerDemo, leerSecretaria } from './almacen';
import { ContextoDemo } from './contexto';
import { DemoNoExiste, faltaLaDemo, PantallaSola } from './pantallas';

export const CLAVE_SESION = ['sesion'] as const;
const PRIMERA_SECRETARIA = 'SEC-01';

const crearDemo = async (): Promise<string> => {
  const { demoId } = await pedir<DemoCreada>('/demos', { metodo: 'POST' });
  guardarDemo(demoId);
  return demoId;
};

/** Da a la aplicación una demo lista para usar: la recordada o una nueva. */
export const ProveedorDemo = ({ children }: { children: ReactNode }) => {
  const cliente = useQueryClient();
  const [elegida, setElegida] = useState(() => leerSecretaria() || PRIMERA_SECRETARIA);
  const secretarias = usarCatalogos().data?.secretarias;
  // La guardada puede no existir: sin esto, la API rechazaría todo lo que se registre.
  const secretariaId = !secretarias || secretarias.some((s) => s.id === elegida) ? elegida : (secretarias[0]?.id ?? PRIMERA_SECRETARIA);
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
    setElegida(id);
  }, []);
  const reemplazo = useMutation({ mutationFn: empezarDeNuevo });

  const demo = useMemo(
    () => (demoId && ahora ? { demoId, ahora, secretariaId, elegirSecretaria, empezarDeNuevo } : null),
    [demoId, ahora, secretariaId, elegirSecretaria, empezarDeNuevo],
  );

  if (faltaLaDemo(reloj.error)) {
    return (
      <DemoNoExiste>
        <p>Puedes empezar otra con los datos originales.</p>
        {reemplazo.error ? <Aviso tipo="error">{reemplazo.error.message}</Aviso> : null}
        <Boton disabled={reemplazo.isPending} onClick={() => reemplazo.mutate()}>
          Empezar una demo nueva
        </Boton>
      </DemoNoExiste>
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
