import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { leerSecretaria } from '../demo/almacen';
import { Rutas } from '../Rutas';
import { apiFalsa, DEMO, falla, OTRA_DEMO, RELOJ } from '../test/api-falsa';
import { montar } from '../test/montar';

const VACIAS = {
  'GET /api/cupos': { cupos: [] },
  'GET /api/agenda': { fecha: '2026-12-16', citas: [] },
  'GET /api/ofertas': { ofertas: [] },
  'GET /api/recordatorios': { fecha: '2026-12-16', recordatorios: [] },
};
const abrir = (rutas: Record<string, unknown> = {}, ruta = '/recordatorios') => {
  const api = apiFalsa({ ...VACIAS, ...rutas });
  return { api, ...montar(<Rutas />, { ruta }) };
};
const abrirReloj = async (usuario: ReturnType<typeof abrir>['usuario']) => {
  await usuario.click(await screen.findByRole('button', { name: /Hora simulada/ }));
  return within(screen.getByRole('dialog', { name: 'Adelantar la hora simulada' }));
};

describe('Marco', () => {
  it('muestra el logo, el centro, el aviso de datos ficticios y la documentación', async () => {
    abrir();
    expect(await screen.findByRole('img', { name: 'UC Christus' })).toBeInTheDocument();
    expect(await screen.findByText('Centro Médico Aurora Providencia (ficticio)')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Demo del challenge No-show. Datos 100 % ficticios.');
    const documentacion = screen.getByRole('link', { name: 'Documentación de la API (se abre en otra pestaña)' });
    expect(documentacion).toHaveAttribute('href', '/api/docs/');
    expect(documentacion).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('href', `#${screen.getByRole('main').id}`);
  });

  it('el pie nombra al autor y enlaza su LinkedIn', async () => {
    abrir();
    const pie = within(await screen.findByRole('contentinfo'));
    expect(pie.getByText(/Diseñado y desarrollado por/)).toHaveTextContent('Diseñado y desarrollado por Gabriel Castillo');
    expect(pie.getByRole('link', { name: 'Gabriel Castillo (LinkedIn, se abre en otra pestaña)' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/jgabriel-castillo/',
    );
  });

  it.each([
    ['/agenda', 'Agenda'],
    ['/cupos', 'Cupos'],
    ['/recordatorios', 'Recordatorios'],
  ])('en %s marca la vista actual, un solo h1 y su título', async (ruta, vista) => {
    abrir({}, ruta);
    const nav = within(await screen.findByRole('navigation', { name: 'Principal' }));
    expect(nav.getByRole('link', { name: vista })).toHaveAttribute('aria-current', 'page');
    expect(nav.getAllByRole('link').filter((a) => a.hasAttribute('aria-current'))).toHaveLength(1);
    expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.title).toBe(`${vista} | Cupos que no se pierden`);
  });

  it('la raíz abre la agenda y una ruta desconocida lo explica', async () => {
    abrir({}, '/');
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/agenda'));
  });

  it('una ruta desconocida ofrece volver a la agenda', async () => {
    abrir({}, '/no-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a la agenda' })).toHaveAttribute('href', '/agenda');
  });

  it('recuerda la secretaria elegida', async () => {
    const { usuario } = abrir();
    await screen.findByRole('option', { name: 'Carla Muñoz' });
    await usuario.selectOptions(screen.getByLabelText('Secretaria'), 'SEC-02');
    expect(screen.getByLabelText('Secretaria')).toHaveValue('SEC-02');
    expect(leerSecretaria()).toBe('SEC-02');
  });
});

describe('Reloj', () => {
  it('«+1 hora» adelanta, cierra el diálogo y muestra la hora nueva', async () => {
    let ahora = RELOJ.ahora;
    const { api, usuario } = abrir({
      'GET /api/reloj': () => ({ ...RELOJ, ahora }),
      'PUT /api/reloj': (c: unknown) => {
        ahora = (c as { ahora: string }).ahora;
        return { ...RELOJ, ahora };
      },
    });
    const dialogo = await abrirReloj(usuario);
    await usuario.click(dialogo.getByRole('button', { name: '+1 hora' }));
    expect(await screen.findByRole('button', { name: /mié 16-12, 13:00/ })).toBeInTheDocument();
    expect(api.de('PUT /api/reloj').map((p) => p.cuerpo)).toEqual([{ ahora: '2026-12-16T13:00' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('permite ir a mañana o elegir una hora', async () => {
    const { api, usuario } = abrir({ 'PUT /api/reloj': RELOJ });
    let dialogo = await abrirReloj(usuario);
    await usuario.click(dialogo.getByRole('button', { name: 'Mañana 09:00' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    dialogo = await abrirReloj(usuario);
    const ir = dialogo.getByRole('button', { name: 'Ir a esa hora' });
    await waitFor(() => expect(ir).toBeEnabled(), { timeout: 2000 });
    fireEvent.change(dialogo.getByLabelText('Día y hora'), { target: { value: '2026-12-17T15:30' } });
    await usuario.click(ir);
    await waitFor(() =>
      expect(api.de('PUT /api/reloj').map((p) => p.cuerpo)).toEqual([{ ahora: '2026-12-17T09:00' }, { ahora: '2026-12-17T15:30' }]),
    );
  });

  it('al final de la demo no ofrece horas que la API rechazaría', async () => {
    const { usuario } = abrir({ 'GET /api/reloj': { ...RELOJ, ahora: '2026-12-18T17:30' } });
    const dialogo = await abrirReloj(usuario);
    expect(dialogo.getByRole('button', { name: '+1 hora' })).toBeDisabled();
    expect(dialogo.getByRole('button', { name: 'Mañana 09:00' })).toBeDisabled();
    expect(dialogo.getByText(/La hora solo avanza/)).toBeInTheDocument();
  });

  it('si otra persona ya adelantó más, muestra el mensaje de la API', async () => {
    const { usuario } = abrir({ 'PUT /api/reloj': falla(409, 'RELOJ_NO_RETROCEDE', 'La hora simulada solo avanza.') });
    const dialogo = await abrirReloj(usuario);
    await usuario.click(dialogo.getByRole('button', { name: '+1 hora' }));
    expect(await dialogo.findByRole('alert')).toHaveTextContent('La hora simulada solo avanza.');
  });
});

describe('MenuDemo', () => {
  const abrirMenu = async (usuario: ReturnType<typeof abrir>['usuario']) => {
    await usuario.click(await screen.findByRole('button', { name: 'Esta demo' }));
    return within(screen.getByRole('dialog', { name: 'Esta demo' }));
  };

  it('copia el enlace de la demo', async () => {
    const { usuario } = abrir();
    const menu = await abrirMenu(usuario);
    await usuario.click(menu.getByRole('button', { name: 'Compartir esta demo' }));
    expect(await menu.findByRole('status')).toHaveTextContent('Enlace copiado');
    expect(await navigator.clipboard.readText()).toBe(`${location.origin}/demo/${DEMO}`);
  });

  it('si no puede copiar, muestra el enlace', async () => {
    const { usuario } = abrir();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('bloqueado'));
    const menu = await abrirMenu(usuario);
    await usuario.click(menu.getByRole('button', { name: 'Compartir esta demo' }));
    expect(await menu.findByLabelText('Copia este enlace')).toHaveValue(`${location.origin}/demo/${DEMO}`);
  });

  it('empezar de nuevo pide confirmación y abre la agenda de otra demo', async () => {
    const { api, usuario } = abrir({ 'POST /api/demos': { demoId: OTRA_DEMO, ahora: RELOJ.ahora } });
    const menu = await abrirMenu(usuario);
    await usuario.click(menu.getByRole('button', { name: 'Empezar de nuevo' }));
    expect(api.de('POST /api/demos')).toHaveLength(0);
    await usuario.click(menu.getByRole('button', { name: 'Sí, empezar de nuevo' }));
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('/agenda'));
    expect(api.de('POST /api/demos')).toHaveLength(1);
    await waitFor(() => expect(api.peticiones.at(-1)?.demoId).toBe(OTRA_DEMO));
  });

  it('si no se puede crear otra demo, lo dice y sigue en la actual', async () => {
    const { usuario } = abrir({ 'POST /api/demos': falla(429, 'DEMASIADAS_DEMOS', 'Se crearon muchas demos. Espera una hora.') });
    const menu = await abrirMenu(usuario);
    await usuario.click(menu.getByRole('button', { name: 'Empezar de nuevo' }));
    await usuario.click(menu.getByRole('button', { name: 'Sí, empezar de nuevo' }));
    expect(await menu.findByRole('alert')).toHaveTextContent('Espera una hora');
  });
});
