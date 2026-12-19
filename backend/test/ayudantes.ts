import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { crearPool } from '../src/db/pool.js';

export const URL_PRUEBA_APP =
  process.env.DB_TEST_URL ?? 'postgres://cupos_app:solo_desarrollo_app@127.0.0.1:15432/cupos_test';
export const URL_PRUEBA_ADMIN =
  process.env.DB_TEST_URL_ADMIN ?? 'postgres://cupos_admin:solo_desarrollo@127.0.0.1:15432/cupos_test';

export const CARPETA_MIGRACIONES = fileURLToPath(new URL('../sql/migraciones', import.meta.url));
export const CARPETA_DATOS = fileURLToPath(new URL('../../datos', import.meta.url));

let app: pg.Pool | undefined;
let admin: pg.Pool | undefined;

/** Pool con el rol de la aplicación (permisos mínimos). */
export const poolPrueba = (): pg.Pool => (app ??= crearPool(URL_PRUEBA_APP));
/** Pool con el dueño de las tablas, solo para preparar y para probar garantías. */
export const poolAdminPrueba = (): pg.Pool => (admin ??= crearPool(URL_PRUEBA_ADMIN));

/** Ejecuta una consulta y devuelve el error de PostgreSQL que lanzó (o falla si no lanzó). */
export const errorDe = async (p: Promise<unknown>): Promise<{ code: string; constraint?: string; message: string }> => {
  try {
    await p;
  } catch (e) {
    return e as { code: string; constraint?: string; message: string };
  }
  throw new Error('Se esperaba un error de la base y no lo hubo');
};

/**
 * Crea una demo vacía con catálogos mínimos de prueba (códigos que no chocan
 * con los datos reales) y devuelve su id. Usa el pool que se le pase.
 */
export const insertarDemoMinima = async (c: pg.Pool): Promise<string> => {
  await c.query(`insert into especialidades values (9999, 'Especialidad de prueba', 'Prueba') on conflict do nothing`);
  await c.query(
    `insert into centros values ('CEN-T', 'Centro de prueba', '0', 13, 'Metropolitana', 13123, 'Providencia') on conflict do nothing`,
  );
  await c.query(`insert into secretarias values ('SEC-T', 'Secretaria de prueba') on conflict do nothing`);
  const r = await c.query<{ id: string }>(`insert into demos (ahora_sim) values ('2026-12-16 12:00') returning id`);
  return r.rows[0]!.id;
};

type CitaPrueba = { citaId: string; inicio: string; box?: string; pacienteId?: string; estado?: string; duracion?: number };

/** Inserta una cita de prueba de 30 minutos (por defecto) en la demo. */
export const insertarCita = (c: pg.Pool, demoId: string, x: CitaPrueba) =>
  c.query(
    `insert into citas (demo_id, cita_id, inicio, duracion_min, profesional_id, box, especialidad_codigo,
       tipo_consulta_codigo, paciente_id, tipo_identificador, estado, centro_id)
     values ($1, $2, $3, $4, 'PROF-T', $5, 9999, 1, $6, 7, $7, 'CEN-T')`,
    [demoId, x.citaId, x.inicio, x.duracion ?? 30, x.box ?? 'B1', x.pacienteId ?? `PAC-${x.citaId}`, x.estado ?? 'agendada'],
  );

/** Crea en la demo una cita cancelada con su cupo, una persona en espera y una oferta. Devuelve el id de la oferta. */
export const insertarOfertaDePrueba = async (c: pg.Pool, demoId: string): Promise<string> => {
  await insertarCita(c, demoId, { citaId: 'CIT-C1', inicio: '2026-12-17 10:00', estado: 'cancelada' });
  await c.query(`insert into cupos (demo_id, cita_id, liberado_sim) values ($1, 'CIT-C1', '2026-12-16 12:00')`, [demoId]);
  await c.query(
    `insert into lista_espera (demo_id, paciente_id, tipo_identificador, especialidad_codigo, prioridad, fecha_ingreso, centro_id)
     values ($1, 'PAC-E1', 7, 9999, 'Alta', '2026-11-28', 'CEN-T')`,
    [demoId],
  );
  const o = await c.query<{ id: string }>(
    `insert into ofertas (demo_id, cupo_id, paciente_id, secretaria_id, creada_sim)
     values ($1, 'CIT-C1', 'PAC-E1', 'SEC-T', '2026-12-16 12:05') returning id`,
    [demoId],
  );
  return o.rows[0]!.id;
};

import type { Config } from '../src/config.js';
import { crearApp } from '../src/app.js';

export const configPrueba = (cambios: Partial<Config> = {}): Config => ({
  puerto: 0,
  databaseUrl: URL_PRUEBA_APP,
  databaseUrlAdmin: URL_PRUEBA_ADMIN,
  datosDir: CARPETA_DATOS,
  limiteDemosPorHora: 1000,
  confiarEnProxy: false,
  ...cambios,
});

/** App de Express conectada a la base de pruebas con el rol de la app. */
export const appPrueba = (cambios: Partial<Config> = {}) => crearApp({ pool: poolPrueba(), config: configPrueba(cambios) });

import request from 'supertest';

/** Cliente de la API dentro de una demo: agrega la cabecera X-Demo-Id a cada petición. */
export const clienteDe = (app: ReturnType<typeof appPrueba>, demoId: string) => ({
  demoId,
  get: (ruta: string) => request(app).get(ruta).set('X-Demo-Id', demoId),
  post: (ruta: string, cuerpo: object) => request(app).post(ruta).set('X-Demo-Id', demoId).send(cuerpo),
  put: (ruta: string, cuerpo: object) => request(app).put(ruta).set('X-Demo-Id', demoId).send(cuerpo),
});

/** Crea una demo con los datos reales y devuelve su cliente. */
export const nuevaDemo = async (app: ReturnType<typeof appPrueba>) =>
  clienteDe(app, (await request(app).post('/api/demos').expect(201)).body.demoId as string);

export type ClienteDemo = ReturnType<typeof clienteDe>;
