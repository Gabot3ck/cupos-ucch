import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CitaAgenda } from '@cupos/compartido';
import { Rutas } from '../../Rutas';
import { apiFalsa, falla, RELOJ } from '../../test/api-falsa';
import { montar } from '../../test/montar';

const cita = (cambios: Partial<CitaAgenda>): CitaAgenda => ({
  citaId: 'CIT-0045', inicio: '2026-12-16T14:00', fin: '2026-12-16T14:30', profesionalId: 'PROF-02', box: 'B2', especialidadCodigo: 3,
  especialidad: 'Cardiología', tipoConsultaCodigo: 1, pacienteId: 'PAC-052', estado: 'agendada', riesgo: { enRiesgo: false, inasistencias90: 0 },
  acciones: [], cupoOrigenId: null, ...cambios,
});
const PAC052 = cita({ riesgo: { enRiesgo: true, inasistencias90: 2 }, acciones: ['confirmada', 'cancelada', 'confirmar_y_llegar'] });
const ATENDIDA = cita({ citaId: 'CIT-0001', inicio: '2026-12-16T09:00', box: 'B1', profesionalId: 'PROF-01', pacienteId: 'PAC-100', estado: 'atendida' });
const CONFIRMADA = cita({ citaId: 'CIT-0046', box: 'B1', profesionalId: 'PROF-01', pacienteId: 'PAC-101', estado: 'confirmada', acciones: ['llego', 'cancelada'] });

const abrir = (rutas: Record<string, unknown> = {}, ruta = '/agenda', citas: CitaAgenda[] = [ATENDIDA, PAC052, CONFIRMADA]) => {
  const api = apiFalsa({ 'GET /api/agenda': { fecha: '2026-12-16', citas }, ...rutas });
  return { api, ...montar(<Rutas />, { ruta }) };
};
const tarjeta = async (paciente: string) => within(await screen.findByRole('article', { name: new RegExp(paciente) }));
const botones = (t: Awaited<ReturnType<typeof tarjeta>>) => t.queryAllByRole('button').map((b) => b.textContent);
const abrirCita = async (usuario: ReturnType<typeof abrir>['usuario'], paciente: string, boton = /Más acciones/) => {
  await usuario.click((await tarjeta(paciente)).getByRole('button', { name: boton }));
  return within(screen.getByRole('dialog', { name: new RegExp(`Cita de ${paciente}`) }));
};

describe('citas del día', () => {
  it('CA5: PAC-052 aparece con la marca de riesgo, y las demás no', async () => {
    abrir();
    expect((await tarjeta('PAC-052')).getByText('Riesgo de inasistencia')).toBeInTheDocument();
    expect((await tarjeta('PAC-101')).queryByText('Riesgo de inasistencia')).not.toBeInTheDocument();
  });

  it('CA4: una cita atendida no ofrece ninguna acción', async () => {
    abrir();
    const t = await tarjeta('PAC-100');
    expect(t.getByText('Atendida')).toBeInTheDocument();
    expect(botones(t)).toEqual([]);
  });

  it('solo ofrece las acciones que entrega la API', async () => {
    const { usuario } = abrir();
    expect(botones(await tarjeta('PAC-052'))).toEqual(['Confirmar a PAC-052', 'Más acciones para PAC-052']);
    const dialogo = await abrirCita(usuario, 'PAC-052');
    expect(dialogo.getByRole('button', { name: 'Confirmar y registrar llegada' })).toBeInTheDocument();
    expect(dialogo.getByRole('button', { name: 'Cancelar la cita' })).toBeInTheDocument();
    expect(dialogo.queryByRole('button', { name: /No asistió|Atendida/ })).not.toBeInTheDocument();
  });

  it('agrupa por hora en pantallas angostas y usa una grilla por box en las anchas', async () => {
    const { unmount } = abrir();
    expect(await screen.findByRole('heading', { level: 2, name: '14:00' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    unmount();
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    abrir();
    const grilla = within(await screen.findByRole('table'));
    expect(grilla.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Hora', 'Box B1PROF-01', 'Box B2PROF-02']);
    expect(grilla.getAllByRole('rowheader').map((c) => c.textContent)).toEqual(['09:00', '14:00']);
  });
});

describe('registrar', () => {
  it('confirmar envía el cambio y muestra el estado nuevo', async () => {
    let citas = [PAC052];
    const { api, usuario } = abrir({
      'GET /api/agenda': () => ({ fecha: '2026-12-16', citas }),
      'POST /api/citas/CIT-0045/estado': () => {
        citas = [{ ...PAC052, estado: 'confirmada', acciones: ['llego', 'cancelada'] }];
        return { cita: citas[0], cupoLiberado: false, cupoId: null };
      },
    });
    await usuario.click((await tarjeta('PAC-052')).getByRole('button', { name: 'Confirmar a PAC-052' }));
    expect(await (await tarjeta('PAC-052')).findByText('Confirmada')).toBeInTheDocument();
    expect(api.de('POST /api/citas/CIT-0045/estado').map((p) => p.cuerpo)).toEqual([{ estado: 'confirmada', secretariaId: 'SEC-01' }]);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('PAC-052: Confirmada'));
  });

  it('confirmar y registrar la llegada usa un solo paso', async () => {
    const { api, usuario } = abrir({ 'POST /api/citas/CIT-0045/llegada': { cita: { ...PAC052, estado: 'llego', acciones: [] } } });
    const dialogo = await abrirCita(usuario, 'PAC-052');
    await usuario.click(dialogo.getByRole('button', { name: 'Confirmar y registrar llegada' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.de('POST /api/citas/CIT-0045/llegada').map((p) => p.cuerpo)).toEqual([{ secretariaId: 'SEC-01' }]);
  });

  it('un cambio que la API rechaza muestra su mensaje junto a la cita', async () => {
    const { usuario } = abrir({ 'POST /api/citas/CIT-0046/estado': falla(409, 'TRANSICION_INVALIDA', 'La cita ya fue atendida.', 'R1') });
    await usuario.click((await tarjeta('PAC-101')).getByRole('button', { name: /^Llegó/ }));
    expect(await (await tarjeta('PAC-101')).findByRole('alert')).toHaveTextContent('La cita ya fue atendida.');
  });
});

describe('cancelar', () => {
  const cancelada = (id: string, cupoId: string | null) => ({ cita: { ...CONFIRMADA, citaId: id, estado: 'cancelada', acciones: [] }, cupoLiberado: cupoId !== null, cupoId });

  it('sin motivo no envía nada y lo pide', async () => {
    const { api, usuario } = abrir();
    const dialogo = await abrirCita(usuario, 'PAC-052');
    await usuario.click(dialogo.getByRole('button', { name: 'Cancelar la cita' }));
    expect(dialogo.getByRole('alert')).toHaveTextContent('Elige el motivo de la cancelación.');
    expect(api.peticiones.filter((p) => p.clave.startsWith('POST'))).toHaveLength(0);
  });

  it('si libera el cupo, lleva a ofrecerlo', async () => {
    const { api, usuario } = abrir({ 'POST /api/citas/CIT-0046/estado': cancelada('CIT-0046', 'CIT-0046') });
    const dialogo = await abrirCita(usuario, 'PAC-101');
    await usuario.click(dialogo.getByRole('radio', { name: 'No puede asistir' }));
    await usuario.click(dialogo.getByRole('button', { name: 'Cancelar la cita' }));
    expect(await dialogo.findByText('Cupo liberado')).toBeInTheDocument();
    expect(dialogo.getByRole('link', { name: 'Ofrecer el cupo' })).toHaveAttribute('href', '/cupos/CIT-0046');
    expect(api.de('POST /api/citas/CIT-0046/estado')[0]?.cuerpo).toEqual({ estado: 'cancelada', motivo: 'no_puede_asistir', secretariaId: 'SEC-01' });
  });

  it('CA3: con menos de 60 minutos explica que no se libera el cupo', async () => {
    const soloCancelar = { ...CONFIRMADA, acciones: ['cancelada' as const] };
    const { usuario } = abrir({ 'POST /api/citas/CIT-0046/estado': cancelada('CIT-0046', null) }, '/agenda', [soloCancelar]);
    const dialogo = await abrirCita(usuario, 'PAC-101', /^Cancelar/);
    await usuario.click(dialogo.getByRole('radio', { name: 'Error de agendamiento' }));
    await usuario.click(dialogo.getByRole('button', { name: 'Cancelar la cita' }));
    expect(await dialogo.findByText('La cita se canceló con menos de 60 minutos: no se libera el cupo.')).toBeInTheDocument();
    expect(dialogo.queryByRole('link')).not.toBeInTheDocument();
  });

  it('si la API lo rechaza, el motivo del rechazo queda en el diálogo', async () => {
    const { usuario } = abrir({ 'POST /api/citas/CIT-0046/estado': falla(409, 'CITA_YA_COMENZO', 'La cita ya comenzó.') });
    const dialogo = await abrirCita(usuario, 'PAC-101');
    await usuario.click(dialogo.getByRole('radio', { name: 'Otro' }));
    await usuario.click(dialogo.getByRole('button', { name: 'Cancelar la cita' }));
    expect(await dialogo.findByRole('alert')).toHaveTextContent('La cita ya comenzó.');
  });
});

describe('volver a la agenda', () => {
  it('después de un cambio hecho en otra vista no muestra los datos anteriores', async () => {
    let responder: (agenda: unknown) => void = () => {};
    let lecturas = 0;
    const { usuario } = abrir({
      'GET /api/agenda': () => {
        lecturas += 1;
        return lecturas === 1 ? { fecha: '2026-12-16', citas: [PAC052] } : new Promise((r) => (responder = r));
      },
      'GET /api/recordatorios': { fecha: '2026-12-16', recordatorios: [{ ...PAC052, inasistencias90: 2, enRiesgo: true, motivo: 'Aún no confirma' }] },
      'POST /api/citas/CIT-0045/estado': { cita: { ...PAC052, estado: 'confirmada' }, cupoLiberado: false, cupoId: null },
    });
    await tarjeta('PAC-052');
    await usuario.click(screen.getByRole('link', { name: 'Recordatorios' }));
    await usuario.click(await screen.findByRole('button', { name: 'Confirmar a PAC-052' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('PAC-052: Confirmada'));
    await usuario.click(screen.getByRole('link', { name: 'Agenda' }));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByText('Cargando la agenda…')).toBeInTheDocument();
    responder({ fecha: '2026-12-16', citas: [{ ...PAC052, estado: 'confirmada', acciones: [] }] });
    expect((await tarjeta('PAC-052')).getByText('Confirmada')).toBeInTheDocument();
  });
});

describe('día y filtros', () => {
  it('abre el día de la hora simulada y permite elegir otro', async () => {
    const { api, usuario } = abrir({ 'GET /api/reloj': { ...RELOJ, ahora: '2026-12-17T09:30' } });
    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda del jueves 17 de diciembre' })).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'vie 18-12' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda del viernes 18 de diciembre' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'vie 18-12' })).toHaveAttribute('aria-pressed', 'true');
    expect(api.peticiones.filter((p) => p.clave.includes('/agenda')).map((p) => p.clave)).toEqual([
      'GET /api/agenda?fecha=2026-12-17',
      'GET /api/agenda?fecha=2026-12-18',
    ]);
  });

  it('una fecha que no es de la agenda abre el día actual', async () => {
    abrir({}, '/agenda?fecha=2031-01-01');
    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda del miércoles 16 de diciembre' })).toBeInTheDocument();
  });

  it('los filtros se combinan, quedan en la dirección y se pueden quitar', async () => {
    const { usuario } = abrir();
    await tarjeta('PAC-052');
    await usuario.selectOptions(screen.getByLabelText('Box'), 'B1');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await usuario.selectOptions(screen.getByLabelText('Estado'), 'agendada');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/agenda?box=B1&estado=agendada');
    expect(screen.getByText('Sin citas con estos filtros.')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });
});

describe('segundo clic después de guardar', () => {
  it('registrar la llegada dos veces seguidas no marca la atención', async () => {
    let citas: CitaAgenda[] = [CONFIRMADA];
    const { api, usuario } = abrir({
      'GET /api/agenda': () => ({ fecha: '2026-12-16', citas }),
      'POST /api/citas/CIT-0046/estado': () => {
        citas = [{ ...CONFIRMADA, estado: 'llego', acciones: ['atendida'] }];
        return { cita: citas[0], cupoLiberado: false, cupoId: null };
      },
    });
    await usuario.click((await tarjeta('PAC-101')).getByRole('button', { name: /^Llegó/ }));
    await usuario.click(await (await tarjeta('PAC-101')).findByRole('button', { name: /^Atendida/ }));
    expect(api.de('POST /api/citas/CIT-0046/estado')).toHaveLength(1);
  });

  it('un doble clic no llega a otra cita que ocupó el mismo lugar', async () => {
    const { api } = abrir({ 'POST /api/citas/CIT-0046/estado': { cita: CONFIRMADA }, 'POST /api/citas/CIT-0045/estado': { cita: PAC052 } });
    const primera = (await tarjeta('PAC-101')).getByRole('button', { name: /^Llegó/ });
    const otra = (await tarjeta('PAC-052')).getByRole('button', { name: /^Confirmar/ });
    fireEvent.click(primera, { clientX: 200, clientY: 300, detail: 1 });
    fireEvent.click(otra, { clientX: 202, clientY: 301, detail: 2 });
    await waitFor(() => expect(api.de('POST /api/citas/CIT-0046/estado')).toHaveLength(1));
    expect(api.de('POST /api/citas/CIT-0045/estado')).toHaveLength(0);
    // Un clic en otro lugar sí es una acción nueva.
    fireEvent.click(otra, { clientX: 500, clientY: 300, detail: 1 });
    await waitFor(() => expect(api.de('POST /api/citas/CIT-0045/estado')).toHaveLength(1));
  });
});

describe('demo compartida', () => {
  it('muestra los cambios de otra persona sin recargar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let citas: CitaAgenda[] = [CONFIRMADA];
      abrir({ 'GET /api/agenda': () => ({ fecha: '2026-12-16', citas }) });
      expect((await tarjeta('PAC-101')).getByText('Confirmada')).toBeInTheDocument();
      citas = [{ ...CONFIRMADA, estado: 'cancelada', acciones: [] }];
      await act(() => vi.advanceTimersByTimeAsync(16_000));
      expect((await tarjeta('PAC-101')).getByText('Cancelada')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('una cita cancelada que venía de la lista de espera ya no dice «Cupo recuperado»', async () => {
    abrir({}, '/agenda', [{ ...CONFIRMADA, cupoOrigenId: 'CIT-0068' }, { ...ATENDIDA, estado: 'cancelada', cupoOrigenId: 'CIT-0069' }]);
    expect((await tarjeta('PAC-101')).getByText('Cupo recuperado')).toBeInTheDocument();
    expect((await tarjeta('PAC-100')).queryByText('Cupo recuperado')).not.toBeInTheDocument();
  });
});

describe('marca de riesgo', () => {
  it('solo aparece en citas que todavía pueden fallar', async () => {
    const enRiesgo = { riesgo: { enRiesgo: true, inasistencias90: 2 } };
    abrir({}, '/agenda', [
      cita({ ...enRiesgo, citaId: 'C1', pacienteId: 'PAC-001', estado: 'agendada' }),
      cita({ ...enRiesgo, citaId: 'C2', pacienteId: 'PAC-002', estado: 'confirmada', box: 'B1' }),
      cita({ ...enRiesgo, citaId: 'C3', pacienteId: 'PAC-003', estado: 'atendida', box: 'B3' }),
      cita({ ...enRiesgo, citaId: 'C4', pacienteId: 'PAC-004', estado: 'no_asistio', box: 'B4' }),
      cita({ ...enRiesgo, citaId: 'C5', pacienteId: 'PAC-005', estado: 'cancelada', box: 'B5' }),
      cita({ ...enRiesgo, citaId: 'C6', pacienteId: 'PAC-006', estado: 'llego', box: 'B6' }),
    ]);
    for (const p of ['PAC-001', 'PAC-002']) expect((await tarjeta(p)).getByText('Riesgo de inasistencia')).toBeInTheDocument();
    for (const p of ['PAC-003', 'PAC-004', 'PAC-005', 'PAC-006']) expect((await tarjeta(p)).queryByText('Riesgo de inasistencia')).not.toBeInTheDocument();
  });
});

describe('limpiar filtros', () => {
  it('aparece con un filtro activo, los quita todos, conserva el día y devuelve el foco', async () => {
    const { usuario } = abrir({}, '/agenda?fecha=2026-12-17&profesional=PROF-01&box=B1&estado=agendada');
    await usuario.click(await screen.findByRole('button', { name: 'Limpiar filtros' }));
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/agenda\?fecha=2026-12-17$/));
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Profesional' })).toHaveFocus();
  });

  it('sin filtros no aparece', async () => {
    abrir();
    await tarjeta('PAC-052');
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument();
  });
});

describe('orden dentro de la tarjeta', () => {
  it('la marca de riesgo va debajo de los botones', async () => {
    abrir();
    const t = await tarjeta('PAC-052');
    const riesgo = t.getByText('Riesgo de inasistencia');
    const boton = t.getByRole('button', { name: 'Más acciones para PAC-052' });
    expect(boton.compareDocumentPosition(riesgo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
