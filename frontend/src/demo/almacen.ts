// Lo único que el navegador recuerda: la demo y la secretaria elegida. Si el
// almacenamiento está bloqueado, funciona en memoria mientras la página siga abierta.
const memoria = new Map<string, string>();

const leer = (clave: string): string | null => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return memoria.get(clave) ?? null;
  }
};
const guardar = (clave: string, valor: string): void => {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    memoria.set(clave, valor);
  }
};

/** Un enlace cortado o con comillas no es una demo, y tampoco cabe en un encabezado HTTP. */
export const esIdDemo = (id: string): boolean => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export const leerDemo = (): string | null => {
  const id = leer('cupos:demo');
  return id !== null && esIdDemo(id) ? id : null;
};
export const guardarDemo = (id: string) => guardar('cupos:demo', id);
export const leerSecretaria = () => leer('cupos:secretaria');
export const guardarSecretaria = (id: string) => guardar('cupos:secretaria', id);
