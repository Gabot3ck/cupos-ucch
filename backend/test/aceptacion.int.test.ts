// CA1, CA2 y los ejemplos adicionales por la API, con los archivos reales.
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import type { CandidatosCupo } from '@cupos/compartido';
import { appPrueba, CARPETA_DATOS, nuevaDemo, poolPrueba, type ClienteDemo } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

const app = appPrueba();
const { CA2, ejemplos_adicionales_con_los_archivos: casos } = JSON.parse(
  readFileSync(`${CARPETA_DATOS}/ejemplos_aceptacion.json`, 'utf8'),
) as {
  CA2: { ofertas: [{ paciente_id: string; respuesta: string }]; esperado_siguiente: string; esperado_ofertas_registradas: number };
  ejemplos_adicionales_con_los_archivos: {
    cupo_cardiologia: { cita_id: string; esperado_primero: string; esperado_segundo: string };
    cupo_dermatologia: { cita_id: string; esperado_primero: string };
  };
};
const cancelarYVer = async (d: ClienteDemo, citaId: string): Promise<CandidatosCupo> => {
  await d.post(`/api/citas/${citaId}/estado`, { estado: 'cancelada', motivo: 'aviso_paciente', secretariaId: 'SEC-01' }).expect(200);
  return (await d.get(`/api/cupos/${citaId}/candidatos`).expect(200)).body;
};

describe('aceptación por la API', () => {
  it('CA1 y CA2 con CIT-0068: orden correcto y, al rechazar, oferta a la siguiente', async () => {
    const d = await nuevaDemo(app);
    const { cita_id, esperado_primero, esperado_segundo } = casos.cupo_cardiologia;
    const c = await cancelarYVer(d, cita_id);
    expect(c.elegibles.slice(0, 2).map((e) => e.pacienteId)).toEqual([esperado_primero, esperado_segundo]);
    expect(c.explicacion).toBe('Con la misma prioridad, es quien espera hace más tiempo (18 días).');
    expect(c.saltados).toContainEqual(expect.objectContaining({ pacienteId: 'PAC-070', motivo: 'otro_centro' }));

    const [{ paciente_id, respuesta }] = CA2.ofertas;
    const { oferta } = (await d.post(`/api/cupos/${cita_id}/ofertas`, { secretariaId: 'SEC-01', pacienteEsperado: paciente_id }).expect(201)).body;
    const r = (await d.post(`/api/ofertas/${oferta.ofertaId}/respuesta`, { respuesta, secretariaId: 'SEC-01' }).expect(200)).body;
    expect(r.oferta).toMatchObject({ pacienteId: paciente_id, respuesta, estado: respuesta, respondidaPor: 'SEC-01' });
    expect(r.siguienteOferta).toMatchObject({ pacienteId: CA2.esperado_siguiente, estado: 'pendiente' });
    const { ofertas } = (await d.get(`/api/ofertas?cupoId=${cita_id}`).expect(200)).body;
    expect(ofertas).toHaveLength(CA2.esperado_ofertas_registradas);
  });

  it('CIT-0088: PAC-060 se salta porque ya tiene CIT-0086 a esa hora', async () => {
    const d = await nuevaDemo(app);
    const { cita_id, esperado_primero } = casos.cupo_dermatologia;
    const c = await cancelarYVer(d, cita_id);
    expect(c.elegibles[0]?.pacienteId).toBe(esperado_primero);
    expect(c.saltados).toContainEqual(
      expect.objectContaining({ pacienteId: 'PAC-060', motivo: 'cita_a_esa_hora', citaConflicto: 'CIT-0086' }),
    );
  });
});
