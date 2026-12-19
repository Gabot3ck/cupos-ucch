// Mide la búsqueda de candidatos con 5.000 personas en lista de espera.
// Usa la base de PRUEBAS local (npm run db:levantar), ya preparada por las pruebas de integración:
//   npm run test:integracion -w @cupos/backend && npx tsx backend/scripts/medir-5000.ts
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { CandidatosCupo } from '@cupos/compartido';
import type { Consulta } from '../src/db/pool.js';
import { listaEnEspera } from '../src/modulos/cupos/datos.js';
import { appPrueba, poolAdminPrueba, poolPrueba } from '../test/ayudantes.js';

const PERSONAS = 5000;
const CITAS = 1000;
const CALENTAMIENTO = 5;
const MEDICIONES = 20;
const CUPO = 'CIT-0068';
const CARDIOLOGIA = 3;

/** Generador con semilla fija (mulberry32): los datos son los mismos en cada corrida. */
const aleatorio = (semilla: number) => () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pool = poolPrueba();
const admin = poolAdminPrueba();
const servidor = appPrueba().listen(0, '127.0.0.1');
await once(servidor, 'listening');
const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`;

const pedir = async <T>(ruta: string, demoId?: string, cuerpo?: object): Promise<T> => {
  const r = await fetch(base + ruta, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(demoId ? { 'x-demo-id': demoId } : {}) },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${await r.text()}`);
  return (await r.json()) as T;
};

try {
  const { demoId } = await pedir<{ demoId: string }>('/demos', undefined, {});
  const azar = aleatorio(20261217);
  const ids = Array.from({ length: PERSONAS }, (_, i) => `PAC-M${String(i + 1).padStart(4, '0')}`);
  const prioridades = ids.map(() => (['Alta', 'Media', 'Baja'] as const)[Math.floor(azar() * 3)]!);
  const fechas = ids.map(() => new Date(Date.UTC(2026, 0, 1 + Math.floor(azar() * 345))).toISOString().slice(0, 10));
  await pool.query(
    `insert into lista_espera (demo_id, paciente_id, tipo_identificador, especialidad_codigo, prioridad, fecha_ingreso, centro_id)
     select $1, x.id, 7, $2, x.prioridad, x.fecha, 'CEN-01'
     from unnest($3::text[], $4::text[], $5::date[]) as x(id, prioridad, fecha)`,
    [demoId, CARDIOLOGIA, ids, prioridades, fechas],
  );
  // Una de cada cuatro citas cae a la hora del cupo; cada una usa su propio box para no violar R6.
  await pool.query(
    `insert into citas (demo_id, cita_id, inicio, duracion_min, profesional_id, box, especialidad_codigo,
       tipo_consulta_codigo, paciente_id, tipo_identificador, estado, centro_id)
     select $1, 'CIT-M' || n, timestamp '2026-12-17 10:00' + (n % 4) * interval '1 hour', 30, 'PROF-M', 'M' || n, $2,
       1, x.id, 7, 'confirmada', 'CEN-01'
     from unnest($3::text[]) with ordinality as x(id, n)`,
    [demoId, CARDIOLOGIA, ids.slice(0, CITAS)],
  );
  await admin.query('analyze lista_espera, citas');
  await pedir(`/citas/${CUPO}/estado`, demoId, { estado: 'cancelada', motivo: 'otro', secretariaId: 'SEC-01' });

  const ruta = `/cupos/${CUPO}/candidatos`;
  const { elegibles, saltados } = await pedir<CandidatosCupo>(ruta, demoId);
  console.log(`Elegibles: ${elegibles.length}. Saltados: ${saltados.length}.`);

  for (let i = 0; i < CALENTAMIENTO; i++) await pedir(ruta, demoId);
  const tiempos: number[] = [];
  for (let i = 0; i < MEDICIONES; i++) {
    const inicio = performance.now();
    await pedir(ruta, demoId);
    tiempos.push(performance.now() - inicio);
  }
  tiempos.sort((a, b) => a - b);
  const mediana = (tiempos[MEDICIONES / 2 - 1]! + tiempos[MEDICIONES / 2]!) / 2;
  const p95 = tiempos[Math.ceil(MEDICIONES * 0.95) - 1]!;
  console.log(`GET /api${ruta} (${MEDICIONES} mediciones): mediana ${mediana.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`);

  // El plan de la misma consulta que usa la API, sin copiar su SQL.
  const plan: string[] = [];
  const explicar = {
    query: async (sql: string, valores: unknown[]) => {
      const r = await pool.query<{ 'QUERY PLAN': string }>(`explain (analyze, buffers) ${sql}`, valores);
      plan.push(...r.rows.map((f) => f['QUERY PLAN']));
      return r;
    },
  } as unknown as Consulta;
  await listaEnEspera(explicar, demoId, [CARDIOLOGIA]);
  console.log(`\nPlan de la consulta de la lista:\n${plan.join('\n')}`);
} finally {
  servidor.close();
  await Promise.all([pool.end(), admin.end()]);
}
