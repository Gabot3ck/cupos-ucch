import type { RequestHandler } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { responderError } from './errores.js';
import type { DemoActual } from './openapi.js';

const Uuid = z.uuid();

/** Valida la cabecera X-Demo-Id y deja la demo (id y hora simulada) en res.locals.demo. */
export const cargarDemo =
  (pool: pg.Pool): RequestHandler =>
  async (req, res, next) => {
    const id = req.get('x-demo-id');
    if (!id || !Uuid.safeParse(id).success) {
      return responderError(res, {
        codigo: 'DEMO_INVALIDA',
        regla: 'DEMO',
        mensaje: 'Falta la cabecera X-Demo-Id con el identificador de la demo. Crea una con POST /api/demos.',
        http: 400,
      });
    }
    const r = await pool.query<{ ahora: string }>('select ahora_sim as ahora from demos where id = $1', [id]);
    const fila = r.rows[0];
    if (!fila) {
      return responderError(res, {
        codigo: 'DEMO_NO_EXISTE',
        regla: 'DEMO',
        mensaje: 'Esta demo no existe. Empieza una nueva.',
        http: 404,
      });
    }
    const demo: DemoActual = { id, ahora: fila.ahora };
    res.locals.demo = demo;
    next();
  };
