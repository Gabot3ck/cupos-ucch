import { afterAll, describe, expect, it } from 'vitest';
import { errorDe, insertarCita, insertarDemoMinima, insertarOfertaDePrueba, poolAdminPrueba, poolPrueba } from './ayudantes.js';

const app = poolPrueba();
const admin = poolAdminPrueba();

afterAll(async () => {
  await app.end();
  await admin.end();
});

describe('R6: un box no se usa dos veces a la misma hora', () => {
  it('rechaza dos citas no canceladas en el mismo box y hora', async () => {
    const d = await insertarDemoMinima(app);
    await insertarCita(app, d, { citaId: 'A', inicio: '2026-12-17 10:00', box: 'B1' });
    const e = await errorDe(insertarCita(app, d, { citaId: 'B', inicio: '2026-12-17 10:15', box: 'B1' }));
    expect(e.code).toBe('23P01');
    expect(e.constraint).toBe('citas_box_sin_solape');
  });

  it('una cita cancelada no bloquea el box', async () => {
    const d = await insertarDemoMinima(app);
    await insertarCita(app, d, { citaId: 'A', inicio: '2026-12-17 10:00', estado: 'cancelada' });
    await expect(insertarCita(app, d, { citaId: 'B', inicio: '2026-12-17 10:00' })).resolves.toBeDefined();
  });

  it('usa intervalos [inicio, fin): 10:00-10:30 y 10:30-11:00 no chocan', async () => {
    const d = await insertarDemoMinima(app);
    await insertarCita(app, d, { citaId: 'A', inicio: '2026-12-17 10:00' });
    await expect(insertarCita(app, d, { citaId: 'B', inicio: '2026-12-17 10:30' })).resolves.toBeDefined();
  });

  it('la misma hora y box en otra demo sí entra', async () => {
    const d1 = await insertarDemoMinima(app);
    const d2 = await insertarDemoMinima(app);
    await insertarCita(app, d1, { citaId: 'A', inicio: '2026-12-17 10:00' });
    await expect(insertarCita(app, d2, { citaId: 'A', inicio: '2026-12-17 10:00' })).resolves.toBeDefined();
  });
});

describe('R4: una persona no tiene dos citas a la misma hora', () => {
  it('rechaza citas que se solapan para el mismo paciente en otro box', async () => {
    const d = await insertarDemoMinima(app);
    await insertarCita(app, d, { citaId: 'A', inicio: '2026-12-17 10:00', box: 'B1', pacienteId: 'PAC-1' });
    const e = await errorDe(insertarCita(app, d, { citaId: 'B', inicio: '2026-12-17 10:15', box: 'B2', pacienteId: 'PAC-1' }));
    expect(e.code).toBe('23P01');
    expect(e.constraint).toBe('citas_paciente_sin_solape');
  });
});

describe('R5: el registro de ofertas no se puede alterar', () => {
  const tablas = ['ofertas', 'respuestas_oferta', 'cambios_estado'] as const;

  const prepararRegistro = async () => {
    const d = await insertarDemoMinima(admin);
    const oferta = await insertarOfertaDePrueba(admin, d);
    await admin.query(
      `insert into respuestas_oferta (demo_id, oferta_id, respuesta, secretaria_id, respondida_sim)
       values ($1, $2, 'rechaza', 'SEC-T', '2026-12-16 12:10')`,
      [d, oferta],
    );
    await admin.query(
      `insert into cambios_estado (demo_id, cita_id, de, a, motivo, secretaria_id, en_sim)
       values ($1, 'CIT-C1', 'agendada', 'cancelada', 'salud', 'SEC-T', '2026-12-16 12:00')`,
      [d],
    );
    return d;
  };

  it.each(tablas)('ni el dueño de las tablas puede modificar ni borrar %s', async (tabla) => {
    const d = await prepararRegistro();
    expect((await errorDe(admin.query(`update ${tabla} set demo_id = demo_id where demo_id = $1`, [d]))).message).toMatch(
      /solo inserción/,
    );
    expect((await errorDe(admin.query(`delete from ${tabla} where demo_id = $1`, [d]))).message).toMatch(/solo inserción/);
    expect((await errorDe(admin.query(`truncate ${tabla} cascade`))).message).toMatch(/solo inserción/);
  });

  it.each(tablas)('el rol de la app no tiene permiso para modificar, borrar ni truncar %s', async (tabla) => {
    const d = await prepararRegistro();
    expect((await errorDe(app.query(`update ${tabla} set demo_id = demo_id where demo_id = $1`, [d]))).code).toBe('42501');
    expect((await errorDe(app.query(`delete from ${tabla} where demo_id = $1`, [d]))).code).toBe('42501');
    expect((await errorDe(app.query(`truncate ${tabla}`))).code).toBe('42501');
  });

  it('una persona no recibe dos ofertas del mismo cupo', async () => {
    const d = await insertarDemoMinima(app);
    await insertarOfertaDePrueba(app, d);
    const e = await errorDe(
      app.query(
        `insert into ofertas (demo_id, cupo_id, paciente_id, secretaria_id, creada_sim)
         values ($1, 'CIT-C1', 'PAC-E1', 'SEC-T', '2026-12-16 12:20')`,
        [d],
      ),
    );
    expect(e.code).toBe('23505');
    expect(e.constraint).toBe('ofertas_un_paciente_por_cupo');
  });

  it('una oferta no puede apuntar a un cupo de otra demo', async () => {
    const d1 = await insertarDemoMinima(app);
    await insertarOfertaDePrueba(app, d1);
    const d2 = await insertarDemoMinima(app);
    const e = await errorDe(
      app.query(
        `insert into ofertas (demo_id, cupo_id, paciente_id, secretaria_id, creada_sim)
         values ($1, 'CIT-C1', 'PAC-E1', 'SEC-T', '2026-12-16 12:20')`,
        [d2],
      ),
    );
    expect(e.code).toBe('23503');
  });
});

describe('permisos de la app', () => {
  it('puede actualizar el estado de una cita, la lista de espera y el reloj de la demo', async () => {
    const d = await insertarDemoMinima(app);
    await insertarCita(app, d, { citaId: 'A', inicio: '2026-12-17 10:00' });
    await expect(app.query(`update citas set estado = 'confirmada' where demo_id = $1`, [d])).resolves.toBeDefined();
    await expect(app.query(`update demos set ahora_sim = '2026-12-16 13:00' where id = $1`, [d])).resolves.toBeDefined();
    await expect(app.query(`update lista_espera set salio_con_cita = null where demo_id = $1`, [d])).resolves.toBeDefined();
  });

  it('no puede borrar citas ni demos', async () => {
    const d = await insertarDemoMinima(app);
    expect((await errorDe(app.query(`delete from citas where demo_id = $1`, [d]))).code).toBe('42501');
    expect((await errorDe(app.query(`delete from demos where id = $1`, [d]))).code).toBe('42501');
  });
});
