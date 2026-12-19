import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';
import { crearPool } from '../src/db/pool.js';
import { appPrueba, configPrueba, poolPrueba } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

describe('app', () => {
  const app = appPrueba();

  it('GET /api/salud informa servicio y base', async () => {
    await request(app).get('/api/salud').expect(200, { estado: 'ok', base: 'ok' });
  });

  it('GET /api/salud responde 503 si la base no está disponible', async () => {
    const poolCaido = crearPool('postgres://nadie:nada@127.0.0.1:1/nada');
    const r = await request(crearApp({ pool: poolCaido, config: configPrueba() })).get('/api/salud').expect(503);
    expect(r.body).toMatchObject({ codigo: 'BASE_NO_DISPONIBLE', regla: 'SALUD' });
    await poolCaido.end();
  });

  it('publica el documento OpenAPI 3.1 con la ruta de salud', async () => {
    const doc = (await request(app).get('/api/openapi.json').expect(200)).body;
    expect(doc.openapi).toMatch(/^3\.1/);
    expect(doc.info.title).toBe('Cupos que no se pierden — API');
    expect(doc.paths['/api/salud'].get).toBeDefined();
  });

  it('sirve Swagger UI en /api/docs', async () => {
    await request(app).get('/api/docs/').expect(200).expect('content-type', /html/);
  });

  it('responde 404 con formato de error para rutas de la API que no existen', async () => {
    const r = await request(app).get('/api/no-existe').expect(404);
    expect(r.body).toEqual({
      codigo: 'RUTA_NO_EXISTE',
      regla: 'ENTRADA',
      mensaje: expect.stringContaining('/api/docs'),
    });
  });

  it('responde 400 si el cuerpo no es JSON válido', async () => {
    const r = await request(app)
      .put('/api/no-existe')
      .set('content-type', 'application/json')
      .send('{malo')
      .expect(400);
    expect(r.body.codigo).toBe('JSON_INVALIDO');
  });

  it('no revela la tecnología del servidor', async () => {
    const r = await request(app).get('/api/salud');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});
