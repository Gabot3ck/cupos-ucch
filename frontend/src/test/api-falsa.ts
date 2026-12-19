import { vi } from 'vitest';
import type { Catalogos, Reloj } from '@cupos/compartido';

export const DEMO = '01a28f0c-5e66-70db-bd21-b0c4c60b6e0e';
export const OTRA_DEMO = '01a28f0c-5e66-70db-bd21-b0c4c60b6e0f';

export const RELOJ: Reloj = { ahora: '2026-12-16T12:00', minimo: '2026-12-16T12:00', maximo: '2026-12-18T18:00' };
export const CATALOGOS: Catalogos = {
  centros: [
    { id: 'CEN-01', nombre: 'Centro Médico Aurora Providencia (ficticio)', codigoDeis: '999001', region: 'Metropolitana de Santiago', comuna: 'Providencia' },
    { id: 'CEN-02', nombre: 'Centro Médico Aurora Ñuñoa (ficticio)', codigoDeis: '999002', region: 'Metropolitana de Santiago', comuna: 'Ñuñoa' },
  ],
  secretarias: [
    { id: 'SEC-01', nombre: 'Ana Rojas' },
    { id: 'SEC-02', nombre: 'Carla Muñoz' },
  ],
  especialidades: [{ codigo: 3, nombreOficial: 'Cardiología', nombreCorto: 'Cardiología' }],
  profesionales: [
    { id: 'PROF-01', especialidadCodigo: 3, box: 'B1' },
    { id: 'PROF-02', especialidadCodigo: 3, box: 'B2' },
  ],
  boxes: ['B1', 'B2'],
};

type Peticion = { readonly clave: string; readonly cuerpo: unknown; readonly demoId: string | null };
type Respuesta = unknown | ((cuerpo: unknown) => unknown);

const FALLA = Symbol('falla');
/** Respuesta de error de la API, con su formato público. */
export const falla = (http: number, codigo: string, mensaje: string, regla = 'PRUEBA') => ({ [FALLA]: http, codigo, regla, mensaje });
/** La red no responde. */
export const SIN_RED = Symbol('sin red');

/**
 * Reemplaza fetch por respuestas fijas: { 'GET /api/cupos': {...} }. Una clave sin consulta
 * (?a=b) sirve para cualquiera. Una función recibe el cuerpo y se evalúa en cada petición.
 */
export const apiFalsa = (rutas: Record<string, Respuesta> = {}) => {
  const todas: Record<string, Respuesta> = { 'GET /api/reloj': RELOJ, 'GET /api/catalogos': CATALOGOS, ...rutas };
  const peticiones: Peticion[] = [];
  vi.stubGlobal('fetch', async (url: string, opciones: RequestInit = {}) => {
    const clave = `${opciones.method ?? 'GET'} ${url}`;
    const cuerpo: unknown = opciones.body ? JSON.parse(String(opciones.body)) : undefined;
    peticiones.push({ clave, cuerpo, demoId: new Headers(opciones.headers).get('x-demo-id') });
    const definida = todas[clave] ?? todas[clave.split('?')[0]!];
    if (definida === undefined) throw new Error(`La prueba no define ${clave}`);
    const valor = typeof definida === 'function' ? await (definida as (c: unknown) => unknown)(cuerpo) : definida;
    if (valor === SIN_RED) throw new TypeError('Failed to fetch');
    if (valor instanceof Response) return valor;
    if (typeof valor === 'object' && valor !== null && FALLA in valor) {
      const { [FALLA]: http, ...error } = valor as { [FALLA]: number };
      return Response.json(error, { status: http });
    }
    return Response.json(valor);
  });
  return { peticiones, de: (clave: string) => peticiones.filter((p) => p.clave === clave) };
};
