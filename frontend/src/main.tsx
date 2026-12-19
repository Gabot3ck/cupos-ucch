import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router';
import { crearClienteConsultas } from './api/consultas';
import { EntrarADemo } from './demo/EntrarADemo';
import { ProveedorDemo } from './demo/ProveedorDemo';
import { Rutas } from './Rutas';
import './estilos.css';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html');

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={crearClienteConsultas()}>
      <BrowserRouter>
        <Routes>
          <Route path="/demo/:demoId" element={<EntrarADemo />} />
          <Route
            path="*"
            element={
              <ProveedorDemo>
                <Rutas />
              </ProveedorDemo>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
