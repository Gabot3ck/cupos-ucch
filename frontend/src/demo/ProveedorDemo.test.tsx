import { screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { apiFalsa, DEMO, falla, OTRA_DEMO, RELOJ, SIN_RED } from '../test/api-falsa';
import { montar, montarSinDemo } from '../test/montar';
import { guardarDemo, guardarSecretaria, leerDemo, leerSecretaria } from './almacen';
import { usarDemo } from './contexto';
import { EntrarADemo } from './EntrarADemo';
import { ProveedorDemo } from './ProveedorDemo';

const Sonda = () => {
  const { demoId, ahora, secretariaId, elegirSecretaria, empezarDeNuevo } = usarDemo();
  return (
    <>
      <p>{`${demoId} ${ahora} ${secretariaId}`}</p>
      <button onClick={() => elegirSecretaria('SEC-02')}>Carla</button>
      <button onClick={() => void empezarDeNuevo()}>De nuevo</button>
    </>
  );
};
const app = (
  <ProveedorDemo>
    <Sonda />
  </ProveedorDemo>
);
const CREADA = { demoId: DEMO, ahora: '2026-12-16T12:00' };

describe('ProveedorDemo', () => {
  it('en la primera visita crea una sola demo y la recuerda', async () => {
    const api = apiFalsa({ 'POST /api/demos': CREADA });
    montarSinDemo(app);
    expect(await screen.findByText(`${DEMO} 2026-12-16T12:00 SEC-01`)).toBeInTheDocument();
    expect(api.de('POST /api/demos')).toHaveLength(1);
    expect(leerDemo()).toBe(DEMO);
  });

  it('al volver sigue en la misma demo, con su hora y su secretaria', async () => {
    guardarSecretaria('SEC-02');
    const api = apiFalsa({ 'GET /api/reloj': { ...RELOJ, ahora: '2026-12-17T09:30' } });
    montar(<Sonda />);
    expect(await screen.findByText(`${DEMO} 2026-12-17T09:30 SEC-02`)).toBeInTheDocument();
    expect(api.de('POST /api/demos')).toHaveLength(0);
  });

  it('si la demo guardada ya no existe, ofrece empezar otra', async () => {
    let existe = false;
    apiFalsa({
      'GET /api/reloj': () => (existe ? RELOJ : falla(404, 'DEMO_NO_EXISTE', 'Esta demo no existe. Empieza una nueva.')),
      'POST /api/demos': () => {
        existe = true;
        return { ...CREADA, demoId: OTRA_DEMO };
      },
    });
    guardarDemo(DEMO);
    const { usuario } = montarSinDemo(app);
    expect(await screen.findByRole('heading', { name: 'Esta demo no existe' })).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Empezar una demo nueva' }));
    expect(await screen.findByText(`${OTRA_DEMO} 2026-12-16T12:00 SEC-01`)).toBeInTheDocument();
    expect(leerDemo()).toBe(OTRA_DEMO);
  });

  it('sin conexión explica qué pasa y permite reintentar', async () => {
    let hayRed = false;
    apiFalsa({ 'POST /api/demos': () => (hayRed ? CREADA : SIN_RED) });
    const { usuario } = montarSinDemo(app);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor');
    hayRed = true;
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(/SEC-01/)).toBeInTheDocument();
  });

  it('con demasiadas demos muestra el mensaje de la API', async () => {
    apiFalsa({ 'POST /api/demos': falla(429, 'DEMASIADAS_DEMOS', 'Se crearon muchas demos. Espera una hora.') });
    montarSinDemo(app);
    expect(await screen.findByRole('alert')).toHaveTextContent('Se crearon muchas demos. Espera una hora.');
  });

  it('empezar de nuevo cambia a otra demo; elegir secretaria la recuerda', async () => {
    apiFalsa({ 'POST /api/demos': { ...CREADA, demoId: OTRA_DEMO } });
    const { usuario } = montar(<Sonda />);
    await usuario.click(await screen.findByRole('button', { name: 'Carla' }));
    expect(screen.getByText(/SEC-02/)).toBeInTheDocument();
    expect(leerSecretaria()).toBe('SEC-02');
    await usuario.click(screen.getByRole('button', { name: 'De nuevo' }));
    expect(await screen.findByText(new RegExp(OTRA_DEMO))).toBeInTheDocument();
    expect(leerDemo()).toBe(OTRA_DEMO);
  });
});

describe('EntrarADemo', () => {
  it('el enlace compartido reemplaza la demo actual y abre la agenda', async () => {
    const api = apiFalsa();
    guardarDemo(OTRA_DEMO);
    montarSinDemo(
      <Routes>
        <Route path="/demo/:demoId" element={<EntrarADemo />} />
        <Route path="/agenda" element={app} />
      </Routes>,
      `/demo/${DEMO}`,
    );
    expect(await screen.findByText(`${DEMO} 2026-12-16T12:00 SEC-01`)).toBeInTheDocument();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/agenda');
    await waitFor(() => expect(api.de('GET /api/reloj').every((p) => p.demoId === DEMO)).toBe(true));
  });
});

describe('enlaces dañados', () => {
  const rutas = (
    <Routes>
      <Route path="/demo/:demoId" element={<EntrarADemo />} />
      <Route path="/agenda" element={app} />
    </Routes>
  );

  it.each(['01a28f0c…', `“${DEMO}”`, 'abc'])('%s: lo explica y permite volver a la demo propia', async (id) => {
    const api = apiFalsa();
    guardarDemo(OTRA_DEMO);
    const { usuario } = montarSinDemo(rutas, `/demo/${encodeURIComponent(id)}`);
    expect(await screen.findByRole('heading', { name: 'Esta demo no existe' })).toBeInTheDocument();
    expect(api.de('GET /api/reloj')).toHaveLength(0);
    await usuario.click(screen.getByRole('button', { name: 'Volver a mi demo' }));
    expect(await screen.findByText(new RegExp(OTRA_DEMO))).toBeInTheDocument();
  });

  it('un enlace bien escrito a una demo que no existe conserva la propia', async () => {
    apiFalsa({ 'GET /api/reloj': falla(404, 'DEMO_NO_EXISTE', 'Esta demo no existe.') });
    guardarDemo(OTRA_DEMO);
    montarSinDemo(rutas, `/demo/${DEMO}`);
    expect(await screen.findByRole('button', { name: 'Volver a mi demo' })).toBeInTheDocument();
    expect(leerDemo()).toBe(OTRA_DEMO);
  });

  it('sin conexión permite reintentar el enlace', async () => {
    let hayRed = false;
    apiFalsa({ 'GET /api/reloj': () => (hayRed ? RELOJ : SIN_RED) });
    const { usuario } = montarSinDemo(rutas, `/demo/${DEMO}`);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(leerDemo()).toBeNull();
    hayRed = true;
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(`${DEMO} 2026-12-16T12:00 SEC-01`)).toBeInTheDocument();
    expect(leerDemo()).toBe(DEMO);
  });

  it('una demo guardada ilegible no deja la aplicación bloqueada', async () => {
    apiFalsa({ 'POST /api/demos': CREADA });
    guardarDemo('01a28f0c…');
    montarSinDemo(app);
    expect(await screen.findByText(`${DEMO} 2026-12-16T12:00 SEC-01`)).toBeInTheDocument();
  });
});

describe('secretaria guardada', () => {
  it.each(['SEC-99', ''])('«%s» no existe: usa la primera de la lista', async (id) => {
    guardarSecretaria(id);
    apiFalsa();
    montar(<Sonda />);
    expect(await screen.findByText(`${DEMO} 2026-12-16T12:00 SEC-01`)).toBeInTheDocument();
  });
});
