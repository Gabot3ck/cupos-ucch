import { afterAll, describe, expect, it } from 'vitest';
import type { CandidatosCupo, CitaAgenda, CupoResumen, OfertaHistorial } from '@cupos/compartido';
import { appPrueba, errorDe, nuevaDemo, poolPrueba, type ClienteDemo } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

const app = appPrueba();
const SEC = { secretariaId: 'SEC-01' };
const CUPO = 'CIT-0068'; // Cardiología, 17-12 10:00
const CARDIOLOGIA = 3;

const cancelar = (d: ClienteDemo, citaId: string) =>
  d.post(`/api/citas/${citaId}/estado`, { estado: 'cancelada', motivo: 'otra_hora', ...SEC }).expect(200);
const demoConCupo = async () => {
  const d = await nuevaDemo(app);
  await cancelar(d, CUPO);
  return d;
};
const candidatos = async (d: ClienteDemo, cupoId = CUPO): Promise<CandidatosCupo> =>
  (await d.get(`/api/cupos/${cupoId}/candidatos`).expect(200)).body;
const ofrecer = (d: ClienteDemo, pacienteEsperado: string, cupoId = CUPO) =>
  d.post(`/api/cupos/${cupoId}/ofertas`, { ...SEC, pacienteEsperado });
const ofertaA = async (d: ClienteDemo, paciente: string, cupoId = CUPO): Promise<OfertaHistorial> =>
  (await ofrecer(d, paciente, cupoId).expect(201)).body.oferta;
const responder = (d: ClienteDemo, o: OfertaHistorial, respuesta: string) =>
  d.post(`/api/ofertas/${o.ofertaId}/respuesta`, { respuesta, ...SEC });
const ofertas = async (d: ClienteDemo, filtro: string): Promise<OfertaHistorial[]> =>
  (await d.get(`/api/ofertas?${filtro}`).expect(200)).body.ofertas;
/** Cancela otra cita de Cardiología del 18-12 y devuelve su cupo, con PAC-022 también en primer lugar. */
const otroCupo = async (d: ClienteDemo): Promise<string> => {
  const citas = (await d.get('/api/agenda?fecha=2026-12-18').expect(200)).body.citas as CitaAgenda[];
  const { citaId } = citas.find((c) => c.especialidadCodigo === CARDIOLOGIA && c.acciones.includes('cancelada'))!;
  await cancelar(d, citaId);
  expect((await candidatos(d, citaId)).elegibles[0]?.pacienteId).toBe('PAC-022');
  return citaId;
};

describe('GET /api/cupos', () => {
  it('lista los cupos iniciales y los nuevos, del más próximo al más lejano', async () => {
    const d = await demoConCupo();
    const { cupos } = (await d.get('/api/cupos').expect(200)).body as { cupos: CupoResumen[] };
    expect(cupos.map((c) => c.cupoId).sort()).toEqual(['CIT-0052', 'CIT-0068', 'CIT-0092', 'CIT-0097', 'CIT-0146', 'CIT-0148']);
    expect(cupos.map((c) => c.inicio)).toEqual(cupos.map((c) => c.inicio).sort());
    expect(cupos.find((c) => c.cupoId === CUPO)).toEqual({
      cupoId: CUPO,
      inicio: '2026-12-17T10:00',
      fin: '2026-12-17T10:30',
      box: 'B1',
      profesionalId: 'PROF-01',
      especialidadCodigo: CARDIOLOGIA,
      especialidad: 'Cardiología',
      centroId: 'CEN-01',
      liberadoEn: '2026-12-16T12:00',
      estado: 'libre',
      ofertaAbierta: null,
    });
  });

  it('muestra la oferta abierta', async () => {
    const d = await demoConCupo();
    const o = await ofertaA(d, 'PAC-022');
    const { cupos } = (await d.get('/api/cupos').expect(200)).body as { cupos: CupoResumen[] };
    expect(cupos.find((c) => c.cupoId === CUPO)).toMatchObject({
      estado: 'en_oferta',
      ofertaAbierta: { ofertaId: o.ofertaId, pacienteId: 'PAC-022' },
    });
  });
});

describe('ofrecer', () => {
  it('registra la oferta con hora simulada, hora real y secretaria', async () => {
    const d = await demoConCupo();
    expect(await ofertaA(d, 'PAC-022')).toEqual({
      ofertaId: expect.any(String),
      cupoId: CUPO,
      pacienteId: 'PAC-022',
      secretariaId: 'SEC-01',
      creadaSim: '2026-12-16T12:00',
      creadaReal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      respuesta: null,
      respondidaSim: null,
      respondidaPor: null,
      estado: 'pendiente',
    });
  });

  it('rechaza a quien no corresponde, con una oferta abierta, un cupo o una secretaria inexistentes', async () => {
    const d = await demoConCupo();
    expect((await ofrecer(d, 'PAC-014').expect(409)).body).toMatchObject({
      codigo: 'CANDIDATO_CAMBIO',
      mensaje: expect.stringContaining('PAC-022'),
    });
    await ofertaA(d, 'PAC-022');
    expect((await ofrecer(d, 'PAC-014').expect(409)).body.codigo).toBe('OFERTA_EN_CURSO');
    expect((await ofrecer(d, 'PAC-022', 'CIT-0001').expect(404)).body.codigo).toBe('CUPO_NO_EXISTE');
    await d.get('/api/cupos/CIT-0001/candidatos').expect(404);
    const r = await d.post(`/api/cupos/${CUPO}/ofertas`, { secretariaId: 'SEC-99', pacienteEsperado: 'PAC-022' }).expect(400);
    expect(r.body.codigo).toBe('SECRETARIA_NO_EXISTE');
  });

  it('dos secretarias ofrecen a la vez: queda una sola oferta', async () => {
    const d = await demoConCupo();
    const rs = await Promise.all([ofrecer(d, 'PAC-022'), ofrecer(d, 'PAC-022')]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await ofertas(d, `cupoId=${CUPO}`)).toHaveLength(1);
  });
});

describe('aceptar', () => {
  it('crea la cita en el horario del cupo, lo recupera y saca a la persona de la lista', async () => {
    const d = await demoConCupo();
    const otro = await otroCupo(d);
    const r = await responder(d, await ofertaA(d, 'PAC-022'), 'acepta').expect(200);
    expect(r.body).toMatchObject({ oferta: { estado: 'acepta' }, siguienteOferta: null, citaCreada: 'CIT-1001' });
    const { citas } = (await d.get('/api/agenda?fecha=2026-12-17').expect(200)).body as { citas: CitaAgenda[] };
    expect(citas.find((c) => c.citaId === 'CIT-1001')).toMatchObject({
      inicio: '2026-12-17T10:00',
      fin: '2026-12-17T10:30',
      profesionalId: 'PROF-01',
      box: 'B1',
      tipoConsultaCodigo: 1,
      pacienteId: 'PAC-022',
      estado: 'agendada',
      cupoOrigenId: CUPO,
    });
    const registro = await poolPrueba().query(
      `select de, a, secretaria_id from cambios_estado where demo_id = $1 and cita_id = 'CIT-1001'`,
      [d.demoId],
    );
    expect(registro.rows).toEqual([{ de: null, a: 'agendada', secretaria_id: 'SEC-01' }]);
    expect((await candidatos(d)).cupo.estado).toBe('recuperado');
    expect((await candidatos(d, otro)).elegibles.map((e) => e.pacienteId)).not.toContain('PAC-022');
    expect((await ofrecer(d, 'PAC-014').expect(409)).body.codigo).toBe('CUPO_RECUPERADO');
  });

  it('con dos ofertas abiertas avisa, y al aceptar una la otra queda sin efecto y su cupo libre', async () => {
    const d = await demoConCupo();
    const otro = await otroCupo(d);
    const primera = await ofertaA(d, 'PAC-022');
    expect((await candidatos(d, otro)).elegibles[0]).toMatchObject({ pacienteId: 'PAC-022', otraOfertaAbierta: true });
    const segunda = await ofertaA(d, 'PAC-022', otro);
    await responder(d, primera, 'acepta').expect(200);
    const c = await candidatos(d, otro);
    expect(c.cupo).toMatchObject({ estado: 'libre', ofertaAbierta: null });
    expect(c.ofertas).toMatchObject([{ ofertaId: segunda.ofertaId, estado: 'sin_efecto' }]);
    expect((await responder(d, segunda, 'acepta').expect(409)).body.codigo).toBe('OFERTA_SIN_EFECTO');
  });

  it('una persona que acepta dos cupos a la vez obtiene una sola cita', async () => {
    const d = await demoConCupo();
    const otro = await otroCupo(d);
    const [a, b] = [await ofertaA(d, 'PAC-022'), await ofertaA(d, 'PAC-022', otro)];
    const rs = await Promise.all([responder(d, a, 'acepta'), responder(d, b, 'acepta')]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    const citas = await poolPrueba().query('select cita_id from citas where demo_id = $1 and cupo_origen_id is not null', [d.demoId]);
    expect(citas.rows).toEqual([{ cita_id: 'CIT-1001' }]);
  });

  it('si la cita nueva se cancela, nace otro cupo', async () => {
    const d = await demoConCupo();
    await responder(d, await ofertaA(d, 'PAC-022'), 'acepta').expect(200);
    expect((await cancelar(d, 'CIT-1001')).body).toMatchObject({ cupoLiberado: true, cupoId: 'CIT-1001' });
    expect((await candidatos(d, 'CIT-1001')).elegibles[0]?.pacienteId).toBe('PAC-014');
  });
});

describe('rechazar o no contestar', () => {
  it('si rechazó otro cupo de ese día, sigue primero y se avisa a qué hora', async () => {
    const d = await demoConCupo();
    await responder(d, await ofertaA(d, 'PAC-022'), 'rechaza').expect(200);
    await cancelar(d, 'CIT-0077'); // Cardiología, 17-12 10:30
    expect((await candidatos(d, 'CIT-0077')).elegibles[0]).toMatchObject({
      pacienteId: 'PAC-022',
      respondioEseDia: { respuesta: 'rechaza', inicio: '2026-12-17T10:00' },
    });
    // Otro día no se avisa.
    expect((await candidatos(d, await otroCupo(d))).elegibles[0]).toMatchObject({ pacienteId: 'PAC-022', respondioEseDia: null });
  });


  it('si la cita recuperada se cancela, el cupo nuevo salta a quienes ya rechazaron o no contestaron esa hora', async () => {
    const d = await demoConCupo();
    const [primero, segundo, tercero, cuarto] = (await candidatos(d)).elegibles.map((e) => e.pacienteId);
    const uno = await ofertaA(d, primero!);
    const dos = (await responder(d, uno, 'rechaza').expect(200)).body.siguienteOferta;
    const tres = (await responder(d, dos, 'no_contesta').expect(200)).body.siguienteOferta;
    expect(tres.pacienteId).toBe(tercero);
    await responder(d, tres, 'acepta').expect(200);
    await cancelar(d, 'CIT-1001');
    const nuevo = await candidatos(d, 'CIT-1001');
    expect(nuevo.elegibles[0]?.pacienteId).toBe(cuarto);
    expect(nuevo.saltados.filter((s) => s.motivo === 'ofrecido_esa_hora').map((s) => s.pacienteId).sort()).toEqual([primero, segundo].sort());
    // Y si también se cancela la segunda recuperación, siguen saltados.
    await responder(d, await ofertaA(d, cuarto!, 'CIT-1001'), 'acepta').expect(200);
    await cancelar(d, 'CIT-1002');
    expect((await candidatos(d, 'CIT-1002')).saltados.filter((s) => s.motivo === 'ofrecido_esa_hora').map((s) => s.pacienteId).sort())
      .toEqual([primero, segundo].sort());
  });


  it('pasa por toda la lista, sin repetir a nadie, hasta quedar sin candidatos', async () => {
    const d = await demoConCupo();
    const esperado = (await candidatos(d)).elegibles.map((e) => e.pacienteId);
    expect(esperado.length).toBeGreaterThan(2);
    let abierta: OfertaHistorial | null = await ofertaA(d, 'PAC-022');
    const ofrecidos: string[] = [];
    while (abierta) {
      ofrecidos.push(abierta.pacienteId);
      abierta = (await responder(d, abierta, ofrecidos.length % 2 ? 'rechaza' : 'no_contesta').expect(200)).body.siguienteOferta;
    }
    expect(ofrecidos).toEqual(esperado);
    expect((await candidatos(d)).cupo.estado).toBe('sin_candidatos');
    expect((await ofrecer(d, 'PAC-022').expect(409)).body.codigo).toBe('SIN_CANDIDATOS');
  });

  it('dos respuestas simultáneas: una gana y se crea una sola oferta siguiente', async () => {
    const d = await demoConCupo();
    const o = await ofertaA(d, 'PAC-022');
    const rs = await Promise.all([responder(d, o, 'rechaza'), responder(d, o, 'rechaza')]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(rs.find((r) => r.status === 409)!.body.codigo).toBe('OFERTA_YA_RESPONDIDA');
    expect(await ofertas(d, `cupoId=${CUPO}`)).toHaveLength(2);
  });
});

describe('vencimiento', () => {
  it('desde la hora de inicio solo se puede cerrar la oferta pendiente', async () => {
    const d = await demoConCupo();
    const o = await ofertaA(d, 'PAC-022');
    await d.put('/api/reloj', { ahora: '2026-12-17T10:00' }).expect(200);
    expect((await candidatos(d)).cupo.estado).toBe('vencido');
    expect((await ofrecer(d, 'PAC-014').expect(409)).body.codigo).toBe('CUPO_VENCIDO');
    expect((await responder(d, o, 'acepta').expect(409)).body.codigo).toBe('CUPO_VENCIDO');
    expect((await responder(d, o, 'no_contesta').expect(200)).body).toMatchObject({ siguienteOferta: null, citaCreada: null });
    expect(await ofertas(d, `cupoId=${CUPO}`)).toHaveLength(1);
  });
});

describe('historial y aislamiento', () => {
  it('filtra por paciente y respuesta, de la más reciente a la más antigua', async () => {
    const d = await demoConCupo();
    await responder(d, await ofertaA(d, 'PAC-022'), 'rechaza').expect(200);
    expect((await ofertas(d, '')).map((o) => o.pacienteId)).toEqual(['PAC-014', 'PAC-022']);
    expect((await ofertas(d, 'pacienteId=PAC-014')).map((o) => o.pacienteId)).toEqual(['PAC-014']);
    expect((await ofertas(d, 'respuesta=rechaza')).map((o) => o.pacienteId)).toEqual(['PAC-022']);
    await d.get('/api/ofertas?respuesta=quizas').expect(400);
  });

  it('una oferta de otra demo no existe, y un identificador mal formado es 400', async () => {
    const [a, b] = [await demoConCupo(), await demoConCupo()];
    const o = await ofertaA(a, 'PAC-022');
    expect((await responder(b, o, 'rechaza').expect(404)).body.codigo).toBe('OFERTA_NO_EXISTE');
    expect(await ofertas(b, '')).toEqual([]);
    expect((await ofertas(a, ''))[0]).toMatchObject({ estado: 'pendiente' });
    await a.post('/api/ofertas/abc/respuesta', { respuesta: 'rechaza', ...SEC }).expect(400);
  });

  it('R5: el rol de la app no puede modificar una oferta', async () => {
    const d = await demoConCupo();
    await ofertaA(d, 'PAC-022');
    const e = await errorDe(poolPrueba().query(`update ofertas set paciente_id = 'PAC-014' where demo_id = $1`, [d.demoId]));
    expect(e.code).toBe('42501');
  });
});
