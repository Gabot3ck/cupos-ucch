import type { ErrorApi } from '@cupos/compartido';

/** Error con el formato público de la API; `http` es 0 si no hubo respuesta. */
export type ErrorDeApi = Error & { readonly codigo: string; readonly regla: string; readonly http: number };

const crearError = (e: ErrorApi, http: number): ErrorDeApi =>
  Object.assign(new Error(e.mensaje), { codigo: e.codigo, regla: e.regla, http });

export const esErrorDeApi = (e: unknown): e is ErrorDeApi => e instanceof Error && 'codigo' in e && 'http' in e;

const sinConexion = (): ErrorDeApi =>
  crearError(
    { codigo: 'SIN_CONEXION', regla: 'RED', mensaje: 'No se pudo conectar con el servidor. Revisa la conexión e intenta de nuevo.' },
    0,
  );

type Opciones = { readonly metodo?: 'GET' | 'POST' | 'PUT'; readonly cuerpo?: object; readonly demoId?: string };

/** Pide una ruta de la API. Rechaza con ErrorDeApi si una regla falla o no hay conexión. */
export const pedir = async <T>(ruta: string, { metodo = 'GET', cuerpo, demoId }: Opciones = {}): Promise<T> => {
  let respuesta: Response;
  let datos: unknown;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(demoId ? { 'X-Demo-Id': demoId } : {}) },
      ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
    });
    datos = await respuesta.json();
  } catch {
    // Sin red, o un proxy respondió algo que no es JSON porque la API no está disponible.
    throw sinConexion();
  }
  if (!respuesta.ok) throw crearError(datos as ErrorApi, respuesta.status);
  return datos as T;
};
