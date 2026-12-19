import { afterAll, describe, expect, it } from 'vitest';
import type { ListaRecordatorios } from '@cupos/compartido';
import { appPrueba, nuevaDemo, poolPrueba, type ClienteDemo } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

const app = appPrueba();
const leer = async (d: ClienteDemo, filtro = ''): Promise<ListaRecordatorios> =>
  (await d.get(`/api/recordatorios${filtro}`).expect(200)).body;

describe('GET /api/recordatorios', () => {
  it('solo incluye citas del día que aún no empiezan, agendadas o confirmadas', async () => {
    const d = await nuevaDemo(app);
    const r = await leer(d, '?fecha=2026-12-16');
    expect(r.recordatorios.length).toBeGreaterThan(0);
    for (const x of r.recordatorios) {
      expect(x.inicio >= '2026-12-16T12:00' && x.inicio < '2026-12-17').toBe(true);
      expect(['agendada', 'confirmada']).toContain(x.estado);
    }
    expect((await leer(d)).recordatorios).toEqual(r.recordatorios); // sin fecha: el día de la hora simulada
  });

  it('PAC-052, en riesgo, va antes que toda cita sin riesgo, con su motivo', async () => {
    const d = await nuevaDemo(app);
    const { recordatorios } = await leer(d, '?fecha=2026-12-16');
    const posicion = recordatorios.findIndex((x) => x.citaId === 'CIT-0049');
    expect(recordatorios[posicion]).toEqual({
      citaId: 'CIT-0049',
      inicio: '2026-12-16T14:00',
      estado: 'agendada',
      inasistencias90: 2,
      enRiesgo: true,
      pacienteId: 'PAC-052',
      profesionalId: 'PROF-01',
      box: 'B1',
      especialidad: 'Cardiología',
      motivo: 'Riesgo de inasistencia: 2 en 90 días · Aún no confirma',
    });
    expect(posicion).toBeLessThan(recordatorios.findIndex((x) => !x.enRiesgo));
  });
});
