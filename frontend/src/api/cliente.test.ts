import { describe, expect, it } from 'vitest';
import { apiFalsa, DEMO, falla, SIN_RED } from '../test/api-falsa';
import { esErrorDeApi, pedir } from './cliente';

const errorDe = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

describe('pedir', () => {
  it('antepone /api, envía la demo y el cuerpo, y devuelve el JSON', async () => {
    const api = apiFalsa({ 'POST /api/citas/CIT-0068/estado': { cupoLiberado: true } });
    const r = await pedir('/citas/CIT-0068/estado', { metodo: 'POST', cuerpo: { estado: 'llego' }, demoId: DEMO });
    expect(r).toEqual({ cupoLiberado: true });
    expect(api.peticiones).toEqual([{ clave: 'POST /api/citas/CIT-0068/estado', cuerpo: { estado: 'llego' }, demoId: DEMO }]);
  });

  it('una regla incumplida rechaza con el código y el mensaje de la API', async () => {
    apiFalsa({ 'GET /api/cupos': falla(409, 'OFERTA_EN_CURSO', 'Registra primero la respuesta.', 'R5') });
    const e = await errorDe(pedir('/cupos'));
    expect(esErrorDeApi(e)).toBe(true);
    expect(e).toMatchObject({ codigo: 'OFERTA_EN_CURSO', regla: 'R5', http: 409, message: 'Registra primero la respuesta.' });
  });

  it.each([
    ['la red no responde', SIN_RED],
    ['responde un proxy con HTML', () => new Response('<html>502</html>', { status: 502 })],
  ])('si %s, informa SIN_CONEXION y qué hacer', async (_caso, respuesta) => {
    apiFalsa({ 'GET /api/cupos': respuesta });
    expect(await errorDe(pedir('/cupos'))).toMatchObject({
      codigo: 'SIN_CONEXION',
      http: 0,
      message: 'No se pudo conectar con el servidor. Revisa la conexión e intenta de nuevo.',
    });
  });

  it('un error cualquiera no es de la API', () => {
    expect(esErrorDeApi(new Error('x'))).toBe(false);
    expect(esErrorDeApi(null)).toBe(false);
  });
});
