import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { appPrueba, poolPrueba } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

const app = appPrueba();
const nuevaDemo = async (): Promise<string> => (await request(app).post('/api/demos').expect(201)).body.demoId;
const filas = async (sql: string, demoId: string) => (await poolPrueba().query(sql, [demoId])).rows;

describe('POST /api/demos', () => {
  it('crea una demo en la hora de referencia', async () => {
    const r = await request(app).post('/api/demos').expect(201);
    expect(r.body).toEqual({ demoId: expect.stringMatching(/^[0-9a-f-]{36}$/), ahora: '2026-12-16T12:00' });
  });

  it('copia la agenda y la lista de espera originales', async () => {
    const d = await nuevaDemo();
    expect(await filas('select count(*)::int as n from citas where demo_id = $1', d)).toEqual([{ n: 153 }]);
    expect(await filas('select count(*)::int as n from lista_espera where demo_id = $1', d)).toEqual([{ n: 40 }]);
  });

  it('crea los cupos de las 5 citas futuras ya canceladas, con motivo sin_informacion', async () => {
    const d = await nuevaDemo();
    const cupos = await filas('select cita_id, liberado_sim from cupos where demo_id = $1 order by cita_id', d);
    expect(cupos.map((c) => c.cita_id)).toEqual(['CIT-0052', 'CIT-0092', 'CIT-0097', 'CIT-0146', 'CIT-0148']);
    expect(cupos.every((c) => c.liberado_sim === '2026-12-16T12:00')).toBe(true);
    const cambios = await filas(`select de, a, motivo, secretaria_id from cambios_estado where demo_id = $1`, d);
    expect(cambios).toHaveLength(5);
    expect(cambios.every((c) => c.de === null && c.a === 'cancelada' && c.motivo === 'sin_informacion' && c.secretaria_id === null)).toBe(true);
  });

  it('limita las demos por dirección IP', async () => {
    const limitada = appPrueba({ limiteDemosPorHora: 2 });
    await request(limitada).post('/api/demos').expect(201);
    await request(limitada).post('/api/demos').expect(201);
    const r = await request(limitada).post('/api/demos').expect(429);
    expect(r.body).toMatchObject({ codigo: 'DEMASIADAS_DEMOS', regla: 'DEMO' });
  });
});

describe('reloj', () => {
  it('avanza la hora de una demo sin afectar a otra', async () => {
    const a = await nuevaDemo();
    const b = await nuevaDemo();
    const r = await request(app).put('/api/reloj').set('X-Demo-Id', a).send({ ahora: '2026-12-17T09:30' }).expect(200);
    expect(r.body).toEqual({ ahora: '2026-12-17T09:30', minimo: '2026-12-16T12:00', maximo: '2026-12-18T18:00' });
    expect((await request(app).get('/api/reloj').set('X-Demo-Id', a).expect(200)).body.ahora).toBe('2026-12-17T09:30');
    expect((await request(app).get('/api/reloj').set('X-Demo-Id', b).expect(200)).body.ahora).toBe('2026-12-16T12:00');
  });

  it('no retrocede', async () => {
    const d = await nuevaDemo();
    const r = await request(app).put('/api/reloj').set('X-Demo-Id', d).send({ ahora: '2026-12-16T11:00' }).expect(409);
    expect(r.body.codigo).toBe('RELOJ_ATRAS');
  });

  it('rechaza horas con zona horaria o en otro formato', async () => {
    const d = await nuevaDemo();
    for (const ahora of ['2026-12-17T10:00:00Z', '17-12-2026 10:00', '2026-12-17 10:00']) {
      const r = await request(app).put('/api/reloj').set('X-Demo-Id', d).send({ ahora }).expect(400);
      expect(r.body.mensaje).toContain('AAAA-MM-DDTHH:mm');
    }
  });
});

describe('cabecera X-Demo-Id', () => {
  it('sin cabecera → 400', async () => {
    const r = await request(app).get('/api/reloj').expect(400);
    expect(r.body.codigo).toBe('DEMO_INVALIDA');
  });
  it('mal formada → 400', async () => {
    await request(app).get('/api/reloj').set('X-Demo-Id', 'abc').expect(400);
  });
  it('de una demo que no existe → 404 que ofrece empezar otra', async () => {
    const r = await request(app).get('/api/reloj').set('X-Demo-Id', randomUUID()).expect(404);
    expect(r.body).toMatchObject({ codigo: 'DEMO_NO_EXISTE', mensaje: expect.stringContaining('nueva') });
  });
});
