import type pg from 'pg';
import type { DemoCreada } from '@cupos/compartido';
import { conTransaccion } from '../../db/pool.js';
import { exito, type Resultado } from '../../dominio/resultado.js';
import { liberaCupo } from '../citas/dominio/liberacion.js';
import { HORA_INICIAL } from '../reloj/dominio.js';
import { canceladasOriginales, copiarOriginales, insertarDemo, registrarCupoInicial } from './datos.js';

/**
 * Crea una demo con los datos originales. Las citas que ya venían canceladas con
 * margen suficiente (R2) nacen con su cupo, liberado a la hora de referencia.
 */
export const crearDemo = (pool: pg.Pool): Promise<Resultado<DemoCreada>> =>
  conTransaccion(pool, async (c) => {
    const demoId = await insertarDemo(c, HORA_INICIAL);
    await copiarOriginales(c, demoId);
    for (const cita of await canceladasOriginales(c)) {
      if (liberaCupo(cita.inicio, HORA_INICIAL)) await registrarCupoInicial(c, demoId, cita.citaId, HORA_INICIAL);
    }
    return exito({ demoId, ahora: HORA_INICIAL });
  });
