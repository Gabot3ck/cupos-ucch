import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Recordatorio } from '@cupos/compartido';
import { Rutas } from '../../Rutas';
import { apiFalsa, falla } from '../../test/api-falsa';
import { montar } from '../../test/montar';

const base: Recordatorio = {
  citaId: 'CIT-0045', inicio: '2026-12-16T14:00', estado: 'agendada', inasistencias90: 2, enRiesgo: true, pacienteId: 'PAC-052',
  profesionalId: 'PROF-01', box: 'B1', especialidad: 'Cardiología', motivo: 'Riesgo de inasistencia: 2 en 90 días · Aún no confirma',
};
const CONFIRMADA: Recordatorio = {
  ...base, citaId: 'CIT-0047', inicio: '2026-12-16T14:30', estado: 'confirmada', inasistencias90: 0, enRiesgo: false, pacienteId: 'PAC-124', motivo: 'Ya confirmó',
};
const abrir = (rutas: Record<string, unknown> = {}, lista = [base, CONFIRMADA], ruta = '/recordatorios') => {
  const api = apiFalsa({ 'GET /api/recordatorios': { fecha: '2026-12-16', recordatorios: lista }, ...rutas });
  return { api, ...montar(<Rutas />, { ruta }) };
};
const items = async () => within(await screen.findByRole('list', { name: 'Personas por recordar, en orden' })).getAllByRole('listitem');

describe('recordatorios', () => {
  it('respeta el orden de la API y dice por qué', async () => {
    abrir();
    const [primero, segundo] = await items();
    expect(primero).toHaveTextContent('PAC-052');
    expect(primero).toHaveTextContent('14:00, box B1, PROF-01, Cardiología');
    expect(within(primero!).getByText('Riesgo de inasistencia: 2 en 90 días · Aún no confirma')).toBeInTheDocument();
    expect(segundo).toHaveTextContent('PAC-124');
  });

  it('solo ofrece confirmar a quien no ha confirmado; cancelar, a todos', async () => {
    abrir();
    const [primero, segundo] = await items();
    expect(within(primero!).getByRole('button', { name: 'Confirmar a PAC-052' })).toBeInTheDocument();
    expect(within(segundo!).queryByRole('button', { name: /Confirmar/ })).not.toBeInTheDocument();
    expect(within(segundo!).getByRole('button', { name: 'Cancelar a PAC-124' })).toBeInTheDocument();
  });

  it('confirmar envía el cambio y actualiza la lista', async () => {
    let lista = [base];
    const { api, usuario } = abrir({
      'GET /api/recordatorios': () => ({ fecha: '2026-12-16', recordatorios: lista }),
      'POST /api/citas/CIT-0045/estado': () => {
        lista = [{ ...base, estado: 'confirmada', motivo: 'Riesgo de inasistencia: 2 en 90 días' }];
        return { cita: { ...base, estado: 'confirmada' }, cupoLiberado: false, cupoId: null };
      },
    });
    await usuario.click(await screen.findByRole('button', { name: 'Confirmar a PAC-052' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Confirmar/ })).not.toBeInTheDocument());
    expect(api.de('POST /api/citas/CIT-0045/estado')[0]?.cuerpo).toEqual({ estado: 'confirmada', secretariaId: 'SEC-01' });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('PAC-052: Confirmada'));
  });

  it('cancelar pide el motivo y ofrece el cupo', async () => {
    const { usuario } = abrir({ 'POST /api/citas/CIT-0047/estado': { cita: CONFIRMADA, cupoLiberado: true, cupoId: 'CIT-0047' } });
    await usuario.click(await screen.findByRole('button', { name: 'Cancelar a PAC-124' }));
    const d = within(screen.getByRole('dialog', { name: 'Cita de PAC-124, 14:30' }));
    await usuario.click(d.getByRole('radio', { name: 'Salud' }));
    await usuario.click(d.getByRole('button', { name: 'Cancelar la cita' }));
    expect(await d.findByRole('link', { name: 'Ofrecer el cupo' })).toHaveAttribute('href', '/cupos/CIT-0047');
  });

  it('un rechazo de la API se ve junto a la persona', async () => {
    const { usuario } = abrir({ 'POST /api/citas/CIT-0045/estado': falla(409, 'TRANSICION_INVALIDA', 'La cita ya fue cancelada.') });
    await usuario.click(await screen.findByRole('button', { name: 'Confirmar a PAC-052' }));
    expect(await within((await items())[0]!).findByRole('alert')).toHaveTextContent('La cita ya fue cancelada.');
  });

  it('sin pendientes lo dice, y permite ver otro día', async () => {
    const { api, usuario } = abrir({}, []);
    expect(await screen.findByText('No quedan citas por recordar este día.')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'jueves 17 de diciembre' }));
    await waitFor(() => expect(api.de('GET /api/recordatorios?fecha=2026-12-17')).toHaveLength(1));
  });
});
