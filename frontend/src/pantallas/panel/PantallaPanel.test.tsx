import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CupoResumen, OfertaHistorial, Panel } from '@cupos/compartido';
import { Rutas } from '../../Rutas';
import { apiFalsa, falla } from '../../test/api-falsa';
import { montar } from '../../test/montar';

const PANEL: Panel = {
  desde: '2026-12-16', hasta: '2026-12-18', liberados: 6, recuperados: 1, enCurso: 5, perdidos: 0, recuperacion: 1 / 6,
  motivosPerdida: { inasistencias: 9, cancelacionesTardias: 0, vencidosSinRecuperar: 0 },
  motivosCancelacion: { otra_hora: 0, no_puede_asistir: 1, ya_no_necesita: 0, error_agendamiento: 0, otro: 0, sin_informacion: 5 },
};
const CUPO: CupoResumen = {
  cupoId: 'CIT-0068', inicio: '2026-12-17T10:00', fin: '2026-12-17T10:30', box: 'B1', profesionalId: 'PROF-01', especialidadCodigo: 3,
  especialidad: 'Cardiología', centroId: 'CEN-01', liberadoEn: '2026-12-16T12:00', estado: 'recuperado', ofertaAbierta: null,
};
const oferta = (ofertaId: string, pacienteId: string, estado: OfertaHistorial['estado']): OfertaHistorial => ({
  ofertaId, cupoId: 'CIT-0068', pacienteId, secretariaId: 'SEC-01', creadaSim: '2026-12-16T12:00', creadaReal: '2026-12-19T20:41:10.199Z',
  respuesta: estado === 'rechaza' || estado === 'acepta' ? estado : null, respondidaSim: null, respondidaPor: null, estado,
});
const OFERTAS = [oferta('of-3', 'PAC-031', 'sin_efecto'), oferta('of-2', 'PAC-014', 'acepta'), oferta('of-1', 'PAC-022', 'rechaza')];

const abrir = (rutas: Record<string, unknown> = {}, ruta = '/panel') => {
  const api = apiFalsa({ 'GET /api/panel': PANEL, 'GET /api/ofertas': { ofertas: OFERTAS }, 'GET /api/cupos': { cupos: [CUPO] }, ...rutas });
  return { api, ...montar(<Rutas />, { ruta }) };
};
const filas = (region: HTMLElement) => within(region).getAllByRole('listitem').map((li) => li.textContent);

describe('cupos recuperados', () => {
  it('dice cuántos se recuperaron, el porcentaje y cuántos siguen en curso', async () => {
    abrir();
    expect(await screen.findByText('Se recuperó 1 de 6 cupos (17 %)')).toBeInTheDocument();
    expect(screen.getByText('5 todavía se pueden recuperar.')).toBeInTheDocument();
    expect(filas(screen.getByRole('list', { name: 'Cupos liberados por resultado' }))).toEqual(['Recuperados1', 'En curso5', 'Perdidos0']);
    expect(document.title).toBe('Panel | Cupos que no se pierden');
  });

  it('sin cupos liberados lo dice, sin porcentajes inventados', async () => {
    abrir({ 'GET /api/panel': { ...PANEL, liberados: 0, recuperados: 0, enCurso: 0, recuperacion: null } });
    expect(await screen.findByText('No hay cupos liberados en estas fechas.')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/NaN|%\)/);
  });

  it('muestra todos los motivos, también los que están en cero', async () => {
    abrir();
    expect(filas(await screen.findByRole('region', { name: 'Por qué se pierden horas' }))).toEqual([
      'Inasistencia9',
      'Cancelación con menos de 60 minutos0',
      'Cupo que comenzó sin recuperarse0',
    ]);
    expect(filas(screen.getByRole('region', { name: 'Por qué se cancela' }))).toEqual([
      'Pide otra hora0', 'No puede asistir1', 'Ya no necesita la atención0', 'Error de agendamiento0', 'Otro0', 'Sin información5',
    ]);
  });
});

describe('rango de fechas', () => {
  it('pide el rango elegido y lo deja en la dirección', async () => {
    const { api, usuario } = abrir();
    await usuario.selectOptions(await screen.findByLabelText('Desde'), '2026-12-17');
    await usuario.selectOptions(screen.getByLabelText('Hasta'), '2026-12-17');
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/panel?desde=2026-12-17&hasta=2026-12-17');
    await waitFor(() => expect(api.de('GET /api/panel?desde=2026-12-17&hasta=2026-12-17')).toHaveLength(1));
  });

  it('un rango al revés muestra el mensaje de la API y deja corregirlo', async () => {
    abrir(
      { 'GET /api/panel?desde=2026-12-18&hasta=2026-12-16': falla(400, 'RANGO_INVALIDO', 'La fecha inicial es posterior a la final. Corrige el rango.') },
      '/panel?desde=2026-12-18&hasta=2026-12-16',
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Corrige el rango.');
    expect(screen.getByLabelText('Desde')).toHaveValue('2026-12-18');
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });
});

describe('historial de ofertas', () => {
  const historial = async () => within(await screen.findByRole('region', { name: 'Historial de ofertas' }));

  it('muestra cada oferta con su cupo, respuesta y secretaria', async () => {
    abrir();
    const h = await historial();
    const celdas = (await h.findAllByRole('row')).slice(1).map((f) => within(f).getAllByRole('cell').map((c) => c.textContent));
    expect(celdas[0]).toEqual(['jue 17-12, 10:00, Cardiología', 'PAC-031', 'Sin efecto: aceptó otro cupo', 'mié 16-12, 12:00', 'Ana Rojas']);
    expect(celdas.map((c) => c[2])).toEqual(['Sin efecto: aceptó otro cupo', 'Aceptó', 'Rechazó']);
    expect(h.getAllByRole('link', { name: /10:00/ })[0]).toHaveAttribute('href', '/cupos/CIT-0068');
  });

  it('filtra por respuesta, persona y cupo', async () => {
    const { api, usuario } = abrir({ 'GET /api/ofertas?respuesta=rechaza': { ofertas: [OFERTAS[2]] } });
    const h = await historial();
    await usuario.selectOptions(await h.findByLabelText('Respuesta'), 'rechaza');
    await waitFor(() => expect(h.getAllByRole('row')).toHaveLength(2));
    await usuario.selectOptions(h.getByLabelText('Persona'), 'PAC-022');
    await usuario.selectOptions(h.getByLabelText('Cupo'), 'CIT-0068');
    await waitFor(() => expect(api.de('GET /api/ofertas?cupoId=CIT-0068&pacienteId=PAC-022&respuesta=rechaza')).toHaveLength(1));
  });

  it('distingue no tener ofertas de no encontrar con los filtros', async () => {
    const { usuario } = abrir({ 'GET /api/ofertas?respuesta=no_contesta': { ofertas: [] } });
    const h = await historial();
    await h.findAllByRole('row');
    await usuario.selectOptions(h.getByLabelText('Respuesta'), 'no_contesta');
    expect(await h.findByText('Sin ofertas con estos filtros.')).toBeInTheDocument();
  });

  it('sin ofertas dice dónde se registran', async () => {
    abrir({ 'GET /api/ofertas': { ofertas: [] } });
    expect(await (await historial()).findByText('Aún no hay ofertas. Se registran al ofrecer un cupo.')).toBeInTheDocument();
  });
});
