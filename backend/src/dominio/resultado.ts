/** Error de una regla de negocio, con el código HTTP con que se informa. */
export type ErrorRegla = {
  readonly codigo: string;
  readonly regla: string;
  readonly mensaje: string;
  readonly http: 400 | 404 | 409 | 429 | 503;
};

export type Resultado<T> = { readonly ok: true; readonly valor: T } | { readonly ok: false; readonly error: ErrorRegla };

export const exito = <T>(valor: T): Resultado<T> => ({ ok: true, valor });
export const fallo = (error: ErrorRegla): Resultado<never> => ({ ok: false, error });
