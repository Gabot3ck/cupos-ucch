import { Outlet } from 'react-router';
import { usarSinDobleClic } from '../comun/dobleClic';
import { Cabecera } from './Cabecera';
import { DatosAtrasados } from './DatosAtrasados';

/** Estructura común de todas las vistas. */
export const Marco = () => (
  <div onClickCapture={usarSinDobleClic()} className="flex min-h-screen flex-col">
    <a
      href="#contenido"
      className="sr-only z-10 rounded bg-morado px-4 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
    >
      Saltar al contenido
    </a>
    <Cabecera />
    <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-7xl grow px-4 pt-5 pb-12 outline-none lg:px-7">
      <DatosAtrasados />
      <Outlet />
    </main>
    <footer className="border-t border-linea bg-gris">
      <div className="mx-auto grid max-w-7xl items-center justify-items-center gap-x-6 px-4 py-2 text-center text-sm lg:grid-cols-[1fr_auto_1fr] lg:px-7">
        <p className="lg:justify-self-start">Demo del challenge No-show. Datos 100 % ficticios.</p>
        <a
          href="/api/docs/"
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center font-semibold text-morado underline underline-offset-4"
        >
          Documentación de la API{' '}
          <span className="sr-only">(se abre en otra pestaña)</span>
        </a>
        <p className="lg:justify-self-end">
          Diseñado y desarrollado por{' '}
          <a
            href="https://www.linkedin.com/in/jgabriel-castillo/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold text-morado underline underline-offset-4"
          >
            Gabriel Castillo{' '}
            <span className="sr-only">(LinkedIn, se abre en otra pestaña)</span>
          </a>
        </p>
      </div>
    </footer>
  </div>
);
