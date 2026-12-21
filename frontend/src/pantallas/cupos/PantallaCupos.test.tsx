import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CandidatosCupo, CupoResumen, EstadoOferta, OfertaHistorial } from '@cupos/compartido';
import { Rutas } from '../../Rutas';
import { apiFalsa, falla, SIN_RED } from '../../test/api-falsa';
import { montar } from '../../test/montar';

// Respuestas tomadas de la API para el cupo CIT-0068.
const CUPO: CupoResumen = {
  cupoId: 'CIT-0068', inicio: '2026-12-17T10:00', fin: '2026-12-17T10:30', box: 'B1', profesionalId: 'PROF-01',
  especialidadCodigo: 3, especialidad: 'Cardiología', centroId: 'CEN-01', liberadoEn: '2026-12-16T12:00', estado: 'libre', ofertaAbierta: null,
};
const enEspera = (pacienteId: string, prioridad: 'Alta' | 'Media' | 'Baja', fechaIngreso: string, centroId = 'CEN-01') =>
  ({ pacienteId, especialidadCodigo: 3, prioridad, fechaIngreso, centroId });
const P022 = enEspera('PAC-022', 'Alta', '2026-11-28');
const P014 = enEspera('PAC-014', 'Alta', '2026-12-01');
const P031 = enEspera('PAC-031', 'Media', '2026-11-20');
const elegible = (p: typeof P022, posicion: number, diasEsperando: number, otraOfertaAbierta = false) => ({ ...p, posicion, diasEsperando, otraOfertaAbierta, respondioEseDia: null });
const OTRO_CENTRO = { ...enEspera('PAC-070', 'Alta', '2026-10-15', 'CEN-02'), motivo: 'otro_centro' as const, citaConflicto: null };
const yaOfrecido = (p: typeof P022) => ({ ...p, motivo: 'ya_ofrecido' as const, citaConflicto: null });
const oferta = (ofertaId: string, pacienteId: string, estado: EstadoOferta): OfertaHistorial => ({
  ofertaId, cupoId: 'CIT-0068', pacienteId, secretariaId: 'SEC-01', creadaSim: '2026-12-16T12:00', creadaReal: '2026-12-19T20:41:10.199Z',
  respuesta: estado === 'pendiente' || estado === 'sin_efecto' ? null : estado, respondidaSim: estado === 'pendiente' ? null : '2026-12-16T12:05',
  respondidaPor: estado === 'pendiente' ? null : 'SEC-01', estado,
});

const LIBRE: CandidatosCupo = {
  cupo: CUPO,
  elegibles: [elegible(P022, 1, 18), elegible(P014, 2, 15), elegible(P031, 3, 26)],
  saltados: [OTRO_CENTRO, { ...enEspera('PAC-081', 'Baja', '2026-10-01'), motivo: 'cita_a_esa_hora', citaConflicto: 'CIT-0086' }, { ...enEspera('PAC-090', 'Baja', '2026-10-02'), motivo: 'ofrecido_esa_hora', citaConflicto: null }],
  explicacion: 'Con la misma prioridad, es quien espera hace más tiempo (18 días).',
  ofertas: [],
};
const CON_OFERTA: CandidatosCupo = {
  cupo: { ...CUPO, estado: 'en_oferta', ofertaAbierta: { ofertaId: 'of-1', pacienteId: 'PAC-022' } },
  elegibles: [elegible(P014, 1, 15), elegible(P031, 2, 26)],
  saltados: [OTRO_CENTRO, yaOfrecido(P022)],
  explicacion: 'Tiene prioridad Alta; la siguiente tiene prioridad Media.',
  ofertas: [oferta('of-1', 'PAC-022', 'pendiente')],
};
const SEGUNDA_OFERTA: CandidatosCupo = {
  cupo: { ...CUPO, estado: 'en_oferta', ofertaAbierta: { ofertaId: 'of-2', pacienteId: 'PAC-014' } },
  elegibles: [elegible(P031, 1, 26)],
  saltados: [OTRO_CENTRO, yaOfrecido(P022), yaOfrecido(P014)],
  explicacion: 'Es la única persona que cumple las condiciones para este cupo.',
  // La API entrega primero la más reciente.
  ofertas: [oferta('of-2', 'PAC-014', 'pendiente'), oferta('of-1', 'PAC-022', 'rechaza')],
};
const con = (base: CandidatosCupo, cupo: Partial<CupoResumen>, cambios: Partial<CandidatosCupo> = {}): CandidatosCupo =>
  ({ ...base, ...cambios, cupo: { ...base.cupo, ...cupo } });

const abrir = (inicial: CandidatosCupo, rutas: (pasar: (a: CandidatosCupo) => void) => Record<string, unknown> = () => ({}), ruta = '/cupos/CIT-0068') => {
  let actual = inicial;
  const api = apiFalsa({
    'GET /api/cupos': () => ({ cupos: [actual.cupo] }),
    'GET /api/cupos/CIT-0068/candidatos': () => actual,
    ...rutas((a) => (actual = a)),
  });
  return { api, ...montar(<Rutas />, { ruta }) };
};
const turno = async () => within(await screen.findByRole('region', { name: 'A quién corresponde' }));
const ACCIONES = /Ofrecer cupo|Aceptó|Rechazó|No contestó/;

describe('a quién corresponde', () => {
  it('CA1: muestra primero a PAC-022, por qué, y quién no corresponde', async () => {
    abrir(LIBRE);
    const t = await turno();
    expect(t.getByText('Corresponde ofrecer a')).toBeInTheDocument();
    expect(t.getByText('PAC-022')).toBeInTheDocument();
    expect(t.getByText('Con la misma prioridad, es quien espera hace más tiempo (18 días).')).toBeInTheDocument();
    const filas = screen.getAllByRole('row').slice(1).map((f) => within(f).getAllByRole('cell').map((c) => c.textContent));
    expect(filas.map((f) => f.slice(0, 5))).toEqual([
      ['1', 'PAC-022', 'Alta', '28-11', '18'],
      ['2', 'PAC-014', 'Alta', '01-12', '15'],
      ['3', 'PAC-031', 'Media', '20-11', '26'],
    ]);
    const no = within(screen.getByRole('region', { name: 'No corresponde' }));
    expect(no.getByText('PAC-070').closest('li')).toHaveTextContent('PAC-070 espera en otro centro');
    expect(no.getByText('PAC-081').closest('li')).toHaveTextContent('PAC-081 ya tiene la cita CIT-0086 a esa hora');
    expect(no.getByText('PAC-090').closest('li')).toHaveTextContent('PAC-090 ya rechazó o no contestó esta hora');
  });

  it('avisa si la persona tiene otra oferta abierta', async () => {
    abrir({ ...LIBRE, elegibles: [elegible(P022, 1, 18, true), elegible(P014, 2, 15)] });
    expect((await turno()).getByText('Tiene otra oferta abierta')).toBeInTheDocument();
  });

  it('avisa si la persona rechazó o no contestó otro cupo de ese día', async () => {
    const rechazo = { ...elegible(P022, 1, 18), respondioEseDia: { respuesta: 'rechaza' as const, inicio: '2026-12-17T09:00' } };
    const silencio = { ...elegible(P014, 2, 15), respondioEseDia: { respuesta: 'no_contesta' as const, inicio: '2026-12-17T08:30' } };
    abrir({ ...LIBRE, elegibles: [rechazo, silencio] });
    expect((await turno()).getByText('Ese día rechazó el cupo de las 09:00')).toBeInTheDocument();
    const fila = screen.getAllByRole('row').find((f) => f.textContent?.includes('PAC-014'))!;
    expect(fila).toHaveTextContent('No contestó por el de las 08:30');
  });

  it('con una oferta abierta no le atribuye la explicación de la persona siguiente', async () => {
    abrir(CON_OFERTA);
    const t = await turno();
    expect(t.getByText('Oferta abierta para')).toBeInTheDocument();
    expect(t.getByText('PAC-022')).toBeInTheDocument();
    expect(t.queryByText(CON_OFERTA.explicacion!)).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /PAC-022/ })).toHaveTextContent('Esperando respuesta');
  });
});

describe('ofrecer y responder', () => {
  it('ofrece a la persona que muestra la pantalla, una sola vez aunque se haga doble clic', async () => {
    const { api } = abrir(LIBRE, (pasar) => ({
      'POST /api/cupos/CIT-0068/ofertas': () => {
        pasar(CON_OFERTA);
        return { oferta: CON_OFERTA.ofertas[0] };
      },
    }));
    const boton = (await turno()).getByRole('button', { name: 'Ofrecer cupo' });
    fireEvent.click(boton);
    fireEvent.click(boton);
    expect(await screen.findByRole('button', { name: 'Rechazó' })).toBeInTheDocument();
    expect(api.de('POST /api/cupos/CIT-0068/ofertas').map((p) => p.cuerpo)).toEqual([{ secretariaId: 'SEC-01', pacienteEsperado: 'PAC-022' }]);
  });

  it('CA2: si PAC-022 rechaza, pasa a PAC-014 y quedan las dos ofertas', async () => {
    const { api, usuario } = abrir(CON_OFERTA, (pasar) => ({
      'POST /api/ofertas/of-1/respuesta': () => {
        pasar(SEGUNDA_OFERTA);
        return { oferta: SEGUNDA_OFERTA.ofertas[1], siguienteOferta: SEGUNDA_OFERTA.ofertas[0], citaCreada: null };
      },
    }));
    await usuario.click((await turno()).getByRole('button', { name: 'Rechazó' }));
    expect(await (await turno()).findByText('PAC-014')).toBeInTheDocument();
    expect(api.de('POST /api/ofertas/of-1/respuesta')[0]?.cuerpo).toEqual({ respuesta: 'rechaza', secretariaId: 'SEC-01' });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('PAC-022 rechazó. El cupo pasa a PAC-014.'));
    const registro = within(screen.getByRole('region', { name: 'Ofertas de este cupo' })).getAllByRole('listitem');
    expect(registro[1]).toHaveTextContent(/PAC-022.*Rechazó.*Ana Rojas.*mié 16-12, 12:05/);
    expect(registro[0]).toHaveTextContent(/PAC-014.*Esperando respuesta/);
    // En la tabla se mantiene el orden de la lista de espera.
    const personas = screen.getAllByRole('row').slice(1).map((f) => within(f).getAllByRole('cell')[1]?.textContent);
    expect(personas).toEqual(['PAC-022', 'PAC-014', 'PAC-031']);
  });

  it('al aceptar sigue en el cupo y dice qué cita se creó', async () => {
    const recuperado = con(CON_OFERTA, { estado: 'recuperado', ofertaAbierta: null }, { saltados: [], ofertas: [oferta('of-1', 'PAC-022', 'acepta')] });
    const { usuario } = abrir(
      CON_OFERTA,
      (pasar) => ({
        'POST /api/ofertas/of-1/respuesta': () => {
          pasar(recuperado);
          return { oferta: recuperado.ofertas[0], siguienteOferta: null, citaCreada: 'CIT-0151' };
        },
      }),
      '/cupos',
    );
    await usuario.click((await turno()).getByRole('button', { name: 'Aceptó' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('PAC-022 aceptó. Se creó la cita CIT-0151.'));
    expect((await turno()).getByText('PAC-022 aceptó este cupo.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ACCIONES })).not.toBeInTheDocument();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/cupos/CIT-0068');
  });

  it('si otra secretaria se adelantó, muestra el mensaje y la situación actual', async () => {
    const { usuario } = abrir(LIBRE, (pasar) => ({
      'POST /api/cupos/CIT-0068/ofertas': () => {
        pasar(SEGUNDA_OFERTA);
        return falla(409, 'CANDIDATO_CAMBIO', 'La lista cambió: ahora corresponde a PAC-014.', 'R4');
      },
    }));
    await usuario.click((await turno()).getByRole('button', { name: 'Ofrecer cupo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La lista cambió: ahora corresponde a PAC-014.');
    expect((await turno()).getByText('PAC-014')).toBeInTheDocument();
  });
});

describe('cupos que no admiten ofertas', () => {
  it.each([
    ['vencido', con(LIBRE, { estado: 'vencido' }), 'El cupo ya comenzó: no admite ofertas nuevas.'],
    ['sin_candidatos', con(LIBRE, { estado: 'sin_candidatos' }, { elegibles: [], explicacion: null }), 'No queda nadie en la lista de espera para este cupo.'],
  ])('%s: explica por qué y no muestra acciones', async (_estado, datos, texto) => {
    abrir(datos);
    expect((await turno()).getByText(texto)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ACCIONES })).not.toBeInTheDocument();
  });

  it('un cupo vencido con oferta pendiente permite cerrarla, pero no aceptarla', async () => {
    abrir(con(CON_OFERTA, { estado: 'vencido' }));
    const t = await turno();
    expect(t.getByRole('button', { name: 'Rechazó' })).toBeEnabled();
    expect(t.getByRole('button', { name: 'No contestó' })).toBeEnabled();
    expect(t.queryByRole('button', { name: 'Aceptó' })).not.toBeInTheDocument();
  });
});

describe('lista de cupos', () => {
  it('abre el primer cupo por recuperar y agrupa por día', async () => {
    const recuperado = { ...CUPO, cupoId: 'CIT-0052', inicio: '2026-12-17T09:00', estado: 'recuperado' as const };
    const viernes = { ...CUPO, cupoId: 'CIT-0146', inicio: '2026-12-18T11:30', box: 'B4', especialidad: 'Traumatología' };
    abrir(LIBRE, () => ({ 'GET /api/cupos': { cupos: [recuperado, CUPO, viernes] } }), '/cupos');
    expect(await screen.findByRole('heading', { level: 2, name: 'Cardiología, jueves 17 de diciembre a las 10:00' })).toBeInTheDocument();
    const lista = within(screen.getByRole('navigation', { name: 'Cupos liberados' }));
    expect(lista.getByRole('link', { name: /10:00/ })).toHaveAttribute('aria-current', 'page');
    expect(lista.getByRole('link', { name: /09:00/ })).toHaveTextContent('Recuperado');
    expect(lista.getByRole('list', { name: 'viernes 18 de diciembre' })).toHaveTextContent('Traumatología');
  });

  it('sin cupos explica cómo aparecen', async () => {
    abrir(LIBRE, () => ({ 'GET /api/cupos': { cupos: [] } }), '/cupos');
    expect(await screen.findByText('No hay cupos liberados. Aparecen aquí al cancelar una cita con 60 minutos o más.')).toBeInTheDocument();
  });

  it('un enlace a un cupo que no existe lo dice y lleva a todos los cupos', async () => {
    abrir(LIBRE, () => ({ 'GET /api/cupos/CIT-9999/candidatos': falla(404, 'CUPO_NO_EXISTE', 'El cupo CIT-9999 no existe en esta demo.') }), '/cupos/CIT-9999');
    expect(await screen.findByRole('alert')).toHaveTextContent('El cupo CIT-9999 no existe en esta demo.');
    expect(screen.getByRole('link', { name: 'Ver todos los cupos' })).toHaveAttribute('href', '/cupos');
  });

  it('sin conexión permite reintentar sin salir de la vista', async () => {
    let hayRed = false;
    const { usuario } = abrir(LIBRE, () => ({ 'GET /api/cupos': () => (hayRed ? { cupos: [CUPO] } : SIN_RED) }), '/cupos');
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    hayRed = true;
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect((await turno()).getByText('PAC-022')).toBeInTheDocument();
  });
});

describe('segundo clic después de guardar', () => {
  it('no responde por la persona siguiente, y luego permite seguir', async () => {
    const { api, usuario } = abrir(CON_OFERTA, (pasar) => ({
      'POST /api/ofertas/of-1/respuesta': () => {
        pasar(SEGUNDA_OFERTA);
        return { oferta: SEGUNDA_OFERTA.ofertas[1], siguienteOferta: SEGUNDA_OFERTA.ofertas[0], citaCreada: null };
      },
      'POST /api/ofertas/of-2/respuesta': { oferta: SEGUNDA_OFERTA.ofertas[0], siguienteOferta: null, citaCreada: null },
    }));
    await usuario.click((await turno()).getByRole('button', { name: 'Rechazó' }));
    expect(await (await turno()).findByText('PAC-014')).toBeInTheDocument();
    const rechazo = (await turno()).getByRole('button', { name: 'Rechazó' });
    await usuario.click(rechazo);
    expect(api.de('POST /api/ofertas/of-2/respuesta')).toHaveLength(0);
    await waitFor(() => expect(rechazo).toBeEnabled(), { timeout: 2000 });
    await usuario.click(rechazo);
    await waitFor(() => expect(api.de('POST /api/ofertas/of-2/respuesta')).toHaveLength(1));
  });
});

describe('textos que no contradicen la situación', () => {
  it('un cupo recuperado dice quién lo aceptó, sin asegurar que la cita siga vigente', async () => {
    abrir(con(CON_OFERTA, { estado: 'recuperado', ofertaAbierta: null }, { saltados: [], ofertas: [oferta('of-1', 'PAC-022', 'acepta')] }));
    const t = await turno();
    expect(t.getByText('PAC-022 aceptó este cupo.')).toBeInTheDocument();
    expect(t.queryByText(/tiene la cita/)).not.toBeInTheDocument();
  });

  it('si todos ya recibieron la oferta, no dice que todos pueden recibir el cupo', async () => {
    abrir(con(LIBRE, { estado: 'sin_candidatos' }, { elegibles: [], explicacion: null, saltados: [yaOfrecido(P022)] }));
    await turno();
    expect(screen.queryByText(/pueden recibir este cupo/)).not.toBeInTheDocument();
    expect(screen.getByText('Nadie queda fuera por su centro ni por otra cita a esa hora.')).toBeInTheDocument();
  });
});

describe('datos desactualizados', () => {
  it('si la oferta se guarda pero la actualización falla, lo avisa y permite reintentar', async () => {
    let hayRed = true;
    const { usuario } = abrir(LIBRE, () => ({
      'GET /api/cupos/CIT-0068/candidatos': () => (hayRed ? LIBRE : SIN_RED),
      'POST /api/cupos/CIT-0068/ofertas': () => {
        hayRed = false;
        return { oferta: CON_OFERTA.ofertas[0] };
      },
    }));
    await usuario.click((await turno()).getByRole('button', { name: 'Ofrecer cupo' }));
    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('No se pudieron actualizar los datos. Lo que ves puede estar desactualizado.');
    hayRed = true;
    await usuario.click(within(aviso).getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
