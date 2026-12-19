import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { crearClienteConsultas } from '../api/consultas';
import { guardarDemo } from '../demo/almacen';
import { ProveedorDemo } from '../demo/ProveedorDemo';
import { DEMO } from './api-falsa';

const Ubicacion = () => {
  const { pathname, search } = useLocation();
  return <output data-testid="ubicacion">{pathname + search}</output>;
};

/** Monta con consultas y router, sin demo. */
export const montarSinDemo = (elemento: ReactNode, ruta = '/') => ({
  usuario: userEvent.setup(),
  ...render(
    <StrictMode>
      <QueryClientProvider client={crearClienteConsultas({ reintentos: 0 })}>
        <MemoryRouter initialEntries={[ruta]}>
          {elemento}
          <Ubicacion />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  ),
});

/** Monta una pantalla dentro de una demo ya guardada. */
export const montar = (elemento: ReactNode, { ruta = '/' }: { ruta?: string } = {}) => {
  guardarDemo(DEMO);
  return montarSinDemo(<ProveedorDemo>{elemento}</ProveedorDemo>, ruta);
};
