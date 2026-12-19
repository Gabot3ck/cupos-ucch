import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { appPrueba, poolPrueba } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

const SIN_DEMO = ['get /api/salud', 'post /api/demos', 'get /api/catalogos'];
const CON_DEMO = [
  'get /api/reloj',
  'put /api/reloj',
  'get /api/agenda',
  'post /api/citas/{id}/estado',
  'post /api/citas/{id}/llegada',
  'get /api/cupos',
  'get /api/cupos/{id}/candidatos',
  'post /api/cupos/{id}/ofertas',
  'post /api/ofertas/{id}/respuesta',
  'get /api/panel',
  'get /api/ofertas',
  'get /api/recordatorios',
];

type Operacion = { parameters?: { name: string; in: string; required?: boolean }[] };

describe('documento OpenAPI', () => {
  it('documenta todas las operaciones y pide X-Demo-Id solo donde corresponde', async () => {
    const doc = (await request(appPrueba()).get('/api/openapi.json').expect(200)).body as { paths: Record<string, Record<string, Operacion>> };
    const operaciones = Object.entries(doc.paths).flatMap(([ruta, metodos]) =>
      Object.entries(metodos).map(([metodo, op]) => ({
        nombre: `${metodo} ${ruta}`,
        pideDemo: (op.parameters ?? []).some((p) => p.in === 'header' && p.name.toLowerCase() === 'x-demo-id' && p.required === true),
      })),
    );
    const nombres = (pideDemo: boolean) => operaciones.filter((o) => o.pideDemo === pideDemo).map((o) => o.nombre).sort();
    expect(nombres(true)).toEqual([...CON_DEMO].sort());
    expect(nombres(false)).toEqual([...SIN_DEMO].sort());
  });
});
