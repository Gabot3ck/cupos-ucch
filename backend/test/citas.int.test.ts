import { afterAll, describe, expect, it } from 'vitest';
import type { CitaAgenda } from '@cupos/compartido';
import { appPrueba, nuevaDemo, poolPrueba, type ClienteDemo } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

const app = appPrueba();
const SEC = { secretariaId: 'SEC-01' };
const CANCELAR = { estado: 'cancelada', motivo: 'aviso_paciente', ...SEC };

const agenda = async (d: ClienteDemo, fecha: string): Promise<CitaAgenda[]> =>
  (await d.get(`/api/agenda?fecha=${fecha}`).expect(200)).body.citas;
const citaDe = async (d: ClienteDemo, fecha: string, citaId: string): Promise<CitaAgenda> => {
  const cita = (await agenda(d, fecha)).find((c) => c.citaId === citaId);
  if (!cita) throw new Error(`${citaId} no está en la agenda del ${fecha}`);
  return cita;
};
const filas = async (d: ClienteDemo, sql: string, ...mas: unknown[]) => (await poolPrueba().query(sql, [d.demoId, ...mas])).rows;
const cambios = (d: ClienteDemo, citaId: string) =>
  filas(d, 'select de, a, motivo, secretaria_id, en_sim from cambios_estado where demo_id = $1 and cita_id = $2 order by id', citaId);
const cuposDe = (d: ClienteDemo, citaId: string) =>
  filas(d, 'select liberado_sim from cupos where demo_id = $1 and cita_id = $2', citaId);

describe('GET /api/agenda', () => {
  it('sin fecha muestra el día de la hora simulada, por hora y box', async () => {
    const d = await nuevaDemo(app);
    const r = (await d.get('/api/agenda').expect(200)).body as { fecha: string; citas: CitaAgenda[] };
    expect(r.fecha).toBe('2026-12-16');
    expect(r.citas.length).toBeGreaterThan(0);
    expect(r.citas.every((c) => c.inicio.startsWith('2026-12-16'))).toBe(true);
    const claves = r.citas.map((c) => `${c.inicio} ${c.box}`);
    expect(claves).toEqual([...claves].sort());
  });

  it('entrega cada cita con su especialidad, horario y acciones permitidas', async () => {
    const d = await nuevaDemo(app);
    expect(await citaDe(d, '2026-12-17', 'CIT-0068')).toEqual({
      citaId: 'CIT-0068',
      inicio: '2026-12-17T10:00',
      fin: '2026-12-17T10:30',
      profesionalId: 'PROF-01',
      box: 'B1',
      especialidadCodigo: 3,
      especialidad: 'Cardiología',
      tipoConsultaCodigo: 1,
      pacienteId: 'PAC-200',
      estado: 'confirmada',
      riesgo: { enRiesgo: false, inasistencias90: 0 },
      acciones: ['cancelada'], // la llegada se registra el día de la cita
      cupoOrigenId: null,
    });
  });

  it('CA5 y R7: el riesgo suma el historial y la agenda', async () => {
    const d = await nuevaDemo(app);
    expect((await citaDe(d, '2026-12-16', 'CIT-0049')).riesgo).toEqual({ enRiesgo: true, inasistencias90: 2 }); // PAC-052
    expect((await citaDe(d, '2026-12-16', 'CIT-0026')).riesgo).toEqual({ enRiesgo: true, inasistencias90: 2 }); // PAC-239
  });

  it('rechaza una fecha con otro formato', async () => {
    const d = await nuevaDemo(app);
    const r = await d.get('/api/agenda?fecha=17-12-2026').expect(400);
    expect(r.body.mensaje).toContain('AAAA-MM-DD');
  });
});

describe('POST /api/citas/:id/estado', () => {
  it('CA4: una cita atendida no pasa a no asistió', async () => {
    const d = await nuevaDemo(app);
    const r = await d.post('/api/citas/CIT-0001/estado', { estado: 'no_asistio', ...SEC }).expect(409);
    expect(r.body).toMatchObject({ codigo: 'TRANSICION_INVALIDA', regla: 'R1' });
    expect(await cambios(d, 'CIT-0001')).toEqual([]);
  });

  it('R2: cancelar con margen libera el cupo y deja registro', async () => {
    const d = await nuevaDemo(app);
    const r = await d.post('/api/citas/CIT-0068/estado', CANCELAR).expect(200);
    expect(r.body).toMatchObject({ cita: { citaId: 'CIT-0068', estado: 'cancelada', acciones: [] }, cupoLiberado: true, cupoId: 'CIT-0068' });
    expect(await cuposDe(d, 'CIT-0068')).toEqual([{ liberado_sim: '2026-12-16T12:00' }]);
    expect(await cambios(d, 'CIT-0068')).toEqual([
      { de: 'confirmada', a: 'cancelada', motivo: 'aviso_paciente', secretaria_id: 'SEC-01', en_sim: '2026-12-16T12:00' },
    ]);
  });

  it('CA3: cancelar a las 09:30 una cita de las 10:00 no libera cupo', async () => {
    const d = await nuevaDemo(app);
    await d.put('/api/reloj', { ahora: '2026-12-17T09:30' }).expect(200);
    const r = await d.post('/api/citas/CIT-0068/estado', CANCELAR).expect(200);
    expect(r.body).toMatchObject({ cita: { estado: 'cancelada' }, cupoLiberado: false, cupoId: null });
    expect(await cuposDe(d, 'CIT-0068')).toEqual([]);
  });

  it('una inasistencia nueva cuenta para el riesgo y no libera cupo', async () => {
    const d = await nuevaDemo(app);
    await d.put('/api/reloj', { ahora: '2026-12-17T10:00' }).expect(200);
    const r = await d.post('/api/citas/CIT-0068/estado', { estado: 'no_asistio', ...SEC }).expect(200);
    expect(r.body).toMatchObject({ cita: { estado: 'no_asistio', riesgo: { inasistencias90: 1 } }, cupoLiberado: false, cupoId: null });
  });

  it('dos cancelaciones simultáneas: una gana y hay un solo registro', async () => {
    const d = await nuevaDemo(app);
    const rs = await Promise.all([1, 2].map(() => d.post('/api/citas/CIT-0068/estado', CANCELAR)));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await cambios(d, 'CIT-0068')).toHaveLength(1);
    expect(await cuposDe(d, 'CIT-0068')).toHaveLength(1);
  });

  it('cancelar exige un motivo, y solo cancelar lo admite', async () => {
    const d = await nuevaDemo(app);
    const sin = await d.post('/api/citas/CIT-0068/estado', { estado: 'cancelada', ...SEC }).expect(400);
    expect(sin.body.mensaje).toContain('motivo');
    expect(sin.body.mensaje).toContain('aviso_paciente');
    const sobra = await d.post('/api/citas/CIT-0068/estado', { estado: 'llego', motivo: 'salud', ...SEC }).expect(400);
    expect(sobra.body.mensaje).toContain('motivo');
  });

  it('un estado desconocido informa los válidos', async () => {
    const d = await nuevaDemo(app);
    const r = await d.post('/api/citas/CIT-0068/estado', { estado: 'perdida', ...SEC }).expect(400);
    for (const estado of ['agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio']) expect(r.body.mensaje).toContain(estado);
  });

  it('una secretaria inexistente se rechaza con las válidas', async () => {
    const d = await nuevaDemo(app);
    const r = await d.post('/api/citas/CIT-0068/estado', { ...CANCELAR, secretariaId: 'SEC-99' }).expect(400);
    expect(r.body).toMatchObject({ codigo: 'SECRETARIA_NO_EXISTE', mensaje: expect.stringContaining('SEC-01') });
  });

  it('una cita inexistente responde 404', async () => {
    const d = await nuevaDemo(app);
    const r = await d.post('/api/citas/CIT-9999/estado', CANCELAR).expect(404);
    expect(r.body.codigo).toBe('CITA_NO_EXISTE');
  });

  it('cancelar en una demo no cambia la otra', async () => {
    const [a, b] = [await nuevaDemo(app), await nuevaDemo(app)];
    await a.post('/api/citas/CIT-0068/estado', CANCELAR).expect(200);
    expect((await citaDe(a, '2026-12-17', 'CIT-0068')).estado).toBe('cancelada');
    expect((await citaDe(b, '2026-12-17', 'CIT-0068')).estado).toBe('confirmada');
    expect(await cuposDe(b, 'CIT-0068')).toEqual([]);
  });
});

describe('POST /api/citas/:id/llegada', () => {
  const demoEl17 = async () => {
    const d = await nuevaDemo(app);
    await d.put('/api/reloj', { ahora: '2026-12-17T08:00' }).expect(200);
    return d;
  };
  const primeraEn = async (d: ClienteDemo, estado: string) => (await agenda(d, '2026-12-17')).find((c) => c.estado === estado)!.citaId;

  it('desde agendada confirma y registra la llegada, con las dos transiciones', async () => {
    const d = await demoEl17();
    const id = await primeraEn(d, 'agendada');
    const r = await d.post(`/api/citas/${id}/llegada`, SEC).expect(200);
    expect(r.body.cita).toMatchObject({ citaId: id, estado: 'llego', acciones: ['atendida'] });
    expect(await cambios(d, id)).toMatchObject([
      { de: 'agendada', a: 'confirmada', secretaria_id: 'SEC-01' },
      { de: 'confirmada', a: 'llego', secretaria_id: 'SEC-01' },
    ]);
  });

  it('desde confirmada registra una sola transición', async () => {
    const d = await demoEl17();
    await d.post('/api/citas/CIT-0068/llegada', SEC).expect(200);
    expect(await cambios(d, 'CIT-0068')).toMatchObject([{ de: 'confirmada', a: 'llego' }]);
  });

  it('antes del día de la cita se rechaza y la cita no cambia', async () => {
    const d = await nuevaDemo(app); // 16-12 12:00; CIT-0068 es el 17-12
    const r = await d.post('/api/citas/CIT-0068/llegada', SEC).expect(409);
    expect(r.body).toMatchObject({ codigo: 'LLEGADA_ANTES_DEL_DIA', regla: 'R1' });
    expect((await citaDe(d, '2026-12-17', 'CIT-0068')).estado).toBe('confirmada');
    expect(await cambios(d, 'CIT-0068')).toEqual([]);
  });

  it('rechaza una cita atendida, una inexistente y una secretaria inexistente', async () => {
    const d = await nuevaDemo(app);
    expect((await d.post('/api/citas/CIT-0001/llegada', SEC).expect(409)).body.codigo).toBe('TRANSICION_INVALIDA');
    expect((await d.post('/api/citas/CIT-9999/llegada', SEC).expect(404)).body.codigo).toBe('CITA_NO_EXISTE');
    expect((await d.post('/api/citas/CIT-0068/llegada', { secretariaId: 'SEC-99' }).expect(400)).body.codigo).toBe('SECRETARIA_NO_EXISTE');
  });
});
