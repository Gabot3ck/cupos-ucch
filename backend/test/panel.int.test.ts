import { afterAll, describe, expect, it } from 'vitest';
import { appPrueba, nuevaDemo, poolAdminPrueba, poolPrueba, type ClienteDemo } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
  await poolAdminPrueba().end();
});

const app = appPrueba();
const panel = async (d: ClienteDemo, rango = '') => (await d.get(`/api/panel${rango}`).expect(200)).body;
const cancelar = (d: ClienteDemo, citaId: string, motivo: string) =>
  d.post(`/api/citas/${citaId}/estado`, { estado: 'cancelada', motivo, secretariaId: 'SEC-01' }).expect(200);

describe('motivos de cancelación', () => {
  it('rechaza los motivos que se dejaron de usar', async () => {
    const d = await nuevaDemo(app);
    await d.post('/api/citas/CIT-0068/estado', { estado: 'cancelada', motivo: 'salud', secretariaId: 'SEC-01' }).expect(400);
  });

  it('las cancelaciones guardadas con un motivo antiguo se cuentan como «otro»', async () => {
    const d = await nuevaDemo(app);
    // El historial es de solo inserción: lo antiguo se conserva tal cual y la base lo sigue aceptando.
    await poolAdminPrueba().query(
      `insert into cambios_estado (demo_id, cita_id, de, a, motivo, secretaria_id, en_sim)
       values ($1, 'CIT-0068', 'agendada', 'cancelada', 'transporte', 'SEC-01', '2026-12-16 12:00')`,
      [d.demoId],
    );
    await cancelar(d, 'CIT-0069', 'ya_no_necesita');
    expect((await panel(d)).motivosCancelacion).toEqual({
      otra_hora: 0, no_puede_asistir: 0, ya_no_necesita: 1, error_agendamiento: 0, otro: 1, sin_informacion: 5,
    });
  });
});

describe('GET /api/panel', () => {
  it('en una demo nueva muestra los cupos iniciales y las inasistencias de la agenda', async () => {
    const d = await nuevaDemo(app);
    expect(await panel(d)).toEqual({
      desde: '2026-12-16',
      hasta: '2026-12-18',
      liberados: 5,
      recuperados: 0,
      enCurso: 5,
      perdidos: 0,
      recuperacion: 0,
      motivosPerdida: { inasistencias: 9, cancelacionesTardias: 0, vencidosSinRecuperar: 0 },
      motivosCancelacion: { otra_hora: 0, no_puede_asistir: 0, ya_no_necesita: 0, error_agendamiento: 0, otro: 0, sin_informacion: 5 },
    });
  });

  it('cuenta un cupo recuperado y el motivo de la cancelación', async () => {
    const d = await nuevaDemo(app);
    await cancelar(d, 'CIT-0068', 'no_puede_asistir');
    const { oferta } = (await d.post('/api/cupos/CIT-0068/ofertas', { secretariaId: 'SEC-01', pacienteEsperado: 'PAC-022' }).expect(201)).body;
    await d.post(`/api/ofertas/${oferta.ofertaId}/respuesta`, { respuesta: 'acepta', secretariaId: 'SEC-01' }).expect(200);
    expect(await panel(d)).toMatchObject({
      liberados: 6,
      recuperados: 1,
      enCurso: 5,
      recuperacion: 0.1667,
      motivosCancelacion: { no_puede_asistir: 1, sin_informacion: 5 },
    });
  });

  it('separa las cancelaciones tardías de los cupos vencidos', async () => {
    const d = await nuevaDemo(app);
    await d.put('/api/reloj', { ahora: '2026-12-17T09:30' }).expect(200);
    await cancelar(d, 'CIT-0068', 'error_agendamiento');
    await d.put('/api/reloj', { ahora: '2026-12-18T18:00' }).expect(200);
    expect(await panel(d)).toMatchObject({
      liberados: 5,
      enCurso: 0,
      perdidos: 5,
      motivosPerdida: { cancelacionesTardias: 1, vencidosSinRecuperar: 5 },
    });
  });

  it('si la cita recuperada se cancela tarde, la hora perdida tiene un solo motivo', async () => {
    const d = await nuevaDemo(app);
    await cancelar(d, 'CIT-0068', 'no_puede_asistir');
    const { oferta } = (await d.post('/api/cupos/CIT-0068/ofertas', { secretariaId: 'SEC-01', pacienteEsperado: 'PAC-022' }).expect(201)).body;
    await d.post(`/api/ofertas/${oferta.ofertaId}/respuesta`, { respuesta: 'acepta', secretariaId: 'SEC-01' }).expect(200);
    await d.put('/api/reloj', { ahora: '2026-12-17T09:30' }).expect(200);
    await cancelar(d, 'CIT-1001', 'error_agendamiento');
    await d.put('/api/reloj', { ahora: '2026-12-18T18:00' }).expect(200);
    // Las 5 horas iniciales vencen y la de CIT-0068 se pierde por la cancelación tardía.
    expect(await panel(d)).toMatchObject({
      liberados: 6,
      recuperados: 0,
      perdidos: 6,
      motivosPerdida: { cancelacionesTardias: 1, vencidosSinRecuperar: 5 },
    });
  });

  it('filtra por la fecha de la cita, con ambos días incluidos', async () => {
    const d = await nuevaDemo(app);
    await cancelar(d, 'CIT-0068', 'no_puede_asistir');
    const total = await panel(d);
    const dias = await Promise.all(['16', '17', '18'].map((dia) => panel(d, `?desde=2026-12-${dia}&hasta=2026-12-${dia}`)));
    expect(dias[1].motivosCancelacion.no_puede_asistir).toBe(1);
    expect(dias[0].motivosCancelacion.no_puede_asistir + dias[2].motivosCancelacion.no_puede_asistir).toBe(0);
    expect(dias.reduce((n, x) => n + x.liberados, 0)).toBe(total.liberados);
  });

  it('rechaza un rango al revés', async () => {
    const d = await nuevaDemo(app);
    expect((await d.get('/api/panel?desde=2026-12-18&hasta=2026-12-16').expect(400)).body.codigo).toBe('RANGO_INVALIDO');
  });
});
