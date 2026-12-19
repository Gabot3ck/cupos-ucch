import { Outlet } from 'react-router';
import { Cabecera } from './Cabecera';

/** Estructura común de todas las vistas. */
export const Marco = () => (
  <div className="flex min-h-screen flex-col">
    <a
      href="#contenido"
      className="sr-only z-10 rounded bg-morado px-4 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
    >
      Saltar al contenido
    </a>
    <Cabecera />
    <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-7xl grow px-4 pt-5 pb-12 outline-none lg:px-7">
      <Outlet />
    </main>
    <footer className="border-t border-linea bg-gris">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 text-sm lg:px-7">
        <p>Demo del challenge No-show. Datos 100 % ficticios.</p>
        <a href="/api/docs/" className="inline-flex min-h-11 items-center font-semibold text-morado underline underline-offset-4">
          Documentación de la API
        </a>
      </div>
    </footer>
  </div>
);
