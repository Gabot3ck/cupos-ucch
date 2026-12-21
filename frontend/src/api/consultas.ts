import { useRef, useState } from 'react';
import { QueryClient, queryOptions, useMutation, useQuery, useQueryClient, type MutateOptions } from '@tanstack/react-query';
import type {
  Agenda,
  CambioEstado,
  CambioEstadoHecho,
  CandidatosCupo,
  Catalogos,
  ConsultaPanel,
  Fecha,
  FiltroOfertas,
  HoraLocal,
  ListaCupos,
  ListaOfertas,
  ListaRecordatorios,
  LlegadaHecha,
  OfertaCreada,
  Panel,
  Reloj,
  Respuesta,
  RespuestaRegistrada,
} from '@cupos/compartido';
import { usarDemo } from '../demo/contexto';
import { esErrorDeApi, pedir } from './cliente';

/** La demo se puede compartir: lo que hace otra persona aparece sin recargar. */
const CADA_15_S = 15_000;

/** Tiempo en que los botones siguen desactivados con los datos nuevos a la vista, para no recibir un segundo clic. */
const PAUSA_MS = 600;

/** Solo se reintenta la falta de conexión; una regla incumplida no cambia por insistir. */
export const crearClienteConsultas = ({ reintentos = 2 } = {}): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always',
        retry: (intentos, e) => intentos < reintentos && esErrorDeApi(e) && e.codigo === 'SIN_CONEXION',
      },
      mutations: { networkMode: 'always' },
    },
  });

/** Arma "?a=1&b=2" con los valores presentes. */
const consulta = (filtro: Readonly<Record<string, string | undefined>>): string => {
  const pares = Object.entries(filtro).filter((x): x is [string, string] => Boolean(x[1]));
  return pares.length === 0 ? '' : `?${new URLSearchParams(pares)}`;
};

// Lectura: las claves empiezan con la demo, para refrescarla completa después de cada escritura.

export const opcionesReloj = (demoId: string | undefined) =>
  queryOptions({
    queryKey: [demoId, 'reloj'],
    queryFn: () => pedir<Reloj>('/reloj', { demoId: demoId! }),
    enabled: demoId !== undefined,
    refetchInterval: CADA_15_S,
  });

export const usarReloj = () => useQuery(opcionesReloj(usarDemo().demoId));

export const usarCatalogos = () =>
  useQuery({ queryKey: ['catalogos'], queryFn: () => pedir<Catalogos>('/catalogos'), staleTime: Infinity });

const usarLectura = <T>(ruta: string) => {
  const { demoId } = usarDemo();
  return useQuery({ queryKey: [demoId, ruta], queryFn: () => pedir<T>(ruta, { demoId }), refetchInterval: CADA_15_S });
};

export const usarAgenda = (fecha: Fecha) => usarLectura<Agenda>(`/agenda${consulta({ fecha })}`);
export const usarCupos = () => usarLectura<ListaCupos>('/cupos');
export const usarCandidatos = (cupoId: string) =>
  usarLectura<CandidatosCupo>(`/cupos/${encodeURIComponent(cupoId)}/candidatos`);
export const usarPanel = (rango: ConsultaPanel) => usarLectura<Panel>(`/panel${consulta(rango)}`);
/** El orden fijo hace que los mismos filtros compartan la misma lectura. */
export const usarOfertas = ({ cupoId, pacienteId, respuesta }: FiltroOfertas) =>
  usarLectura<ListaOfertas>(`/ofertas${consulta({ cupoId, pacienteId, respuesta })}`);
export const usarRecordatorios = (fecha: Fecha) => usarLectura<ListaRecordatorios>(`/recordatorios${consulta({ fecha })}`);

// Escritura: termina cuando la pantalla ya tiene los datos nuevos, también si una regla la rechazó.

type Sesion = { readonly demoId: string; readonly secretariaId: string };

const usarEscritura = <V, R>(enviar: (valor: V, sesion: Sesion) => Promise<R>) => {
  const { demoId, secretariaId } = usarDemo();
  const cliente = useQueryClient();
  const enVuelo = useRef(false);
  const [enPausa, setEnPausa] = useState(false);
  const liberar = () => {
    enVuelo.current = false;
    setEnPausa(false);
  };
  const mutacion = useMutation({
    mutationFn: (valor: V) => enviar(valor, { demoId, secretariaId }),
    onSettled: async (_datos, error) => {
      // Las otras vistas se vuelven a pedir al entrar, para no mostrar un instante los datos anteriores.
      cliente.removeQueries({ queryKey: [demoId], type: 'inactive' });
      const refresco = cliente.invalidateQueries({ queryKey: [demoId] });
      // Sin conexión el refresco tampoco llegará: se informa el error de inmediato.
      if (esErrorDeApi(error) && error.codigo === 'SIN_CONEXION') return liberar();
      await refresco;
      setEnPausa(true);
      setTimeout(liberar, PAUSA_MS);
    },
  });
  /** Ignora el segundo clic, que puede llegar antes de que el botón se vea desactivado. */
  const enviarUna = mutacion.mutate as (valor: V, opciones?: MutateOptions<R, Error, V>) => void;
  const mutate: typeof enviarUna = (valor, opciones) => {
    if (enVuelo.current) return;
    enVuelo.current = true;
    enviarUna(valor, opciones);
  };
  return { ...mutacion, mutate, ocupado: mutacion.isPending || enPausa };
};

export const usarCambiarEstado = () =>
  usarEscritura(({ citaId, ...cambio }: { citaId: string } & Pick<CambioEstado, 'estado' | 'motivo'>, { demoId, secretariaId }) =>
    pedir<CambioEstadoHecho>(`/citas/${citaId}/estado`, { metodo: 'POST', cuerpo: { ...cambio, secretariaId }, demoId }),
  );

export const usarLlegada = () =>
  usarEscritura(({ citaId }: { citaId: string }, { demoId, secretariaId }) =>
    pedir<LlegadaHecha>(`/citas/${citaId}/llegada`, { metodo: 'POST', cuerpo: { secretariaId }, demoId }),
  );

export const usarOfrecer = () =>
  usarEscritura(({ cupoId, pacienteEsperado }: { cupoId: string; pacienteEsperado: string }, { demoId, secretariaId }) =>
    pedir<OfertaCreada>(`/cupos/${cupoId}/ofertas`, { metodo: 'POST', cuerpo: { secretariaId, pacienteEsperado }, demoId }),
  );

export const usarResponder = () =>
  usarEscritura(({ ofertaId, respuesta }: { ofertaId: string; respuesta: Respuesta }, { demoId, secretariaId }) =>
    pedir<RespuestaRegistrada>(`/ofertas/${ofertaId}/respuesta`, { metodo: 'POST', cuerpo: { respuesta, secretariaId }, demoId }),
  );

export const usarAdelantarReloj = () =>
  usarEscritura((ahora: HoraLocal, { demoId }) => pedir<Reloj>('/reloj', { metodo: 'PUT', cuerpo: { ahora }, demoId }));
