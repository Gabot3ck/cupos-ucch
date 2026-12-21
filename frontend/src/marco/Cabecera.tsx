import { NavLink } from 'react-router';
import { usarCatalogos } from '../api/consultas';
import { Icono, type NombreIcono } from '../comun/Icono';
import { NOMBRE } from '../comun/titulo';
import { usarDemo } from '../demo/contexto';
import { MenuDemo } from './MenuDemo';
import { Reloj } from './Reloj';

const VISTAS: readonly { readonly ruta: string; readonly nombre: string; readonly icono: NombreIcono }[] = [
  { ruta: '/agenda', nombre: 'Agenda', icono: 'agenda' },
  { ruta: '/cupos', nombre: 'Cupos', icono: 'reloj' },
  { ruta: '/panel', nombre: 'Panel', icono: 'panel' },
  { ruta: '/recordatorios', nombre: 'Recordatorios', icono: 'recordatorio' },
];

const Navegacion = () => (
  <nav aria-label="Principal" className="order-last w-full lg:order-none lg:ml-auto lg:w-auto">
    {/* Bajo 1024 px, columnas iguales: los círculos quedan a la misma distancia aunque los textos midan distinto. */}
    <ul className="grid w-full max-w-[22rem] grid-cols-4 lg:flex lg:w-auto lg:max-w-none lg:gap-6">
      {VISTAS.map(({ ruta, nombre, icono }) => (
        <li key={ruta}>
          <NavLink
            to={ruta}
            className="group flex min-h-11 min-w-11 flex-col items-center whitespace-nowrap gap-1 text-sm aria-[current=page]:font-semibold lg:flex-row lg:gap-2.5 lg:text-base"
          >
            {/* El enlace completo, con su texto, mantiene los 44 px para tocar; el círculo es solo el dibujo. */}
            <span className="grid size-[42px] place-items-center rounded-full md:size-[43px] lg:size-11 border border-azul text-azul group-hover:bg-halo group-aria-[current=page]:border-morado group-aria-[current=page]:bg-morado group-aria-[current=page]:text-white">
              <Icono nombre={icono} className="size-4" />
            </span>
            {nombre}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);

const Secretaria = () => {
  const { secretariaId, elegirSecretaria } = usarDemo();
  const secretarias = usarCatalogos().data?.secretarias ?? [{ id: secretariaId, nombre: secretariaId }];
  return (
    <label className="flex items-center gap-2">
      <span className="max-sm:sr-only">Secretaria</span>
      <select
        value={secretariaId}
        onChange={(e) => elegirSecretaria(e.target.value)}
        className="min-h-11 border-b border-texto-2 bg-white px-1 font-semibold"
      >
        {secretarias.map(({ id, nombre }) => (
          <option key={id} value={id}>
            {nombre}
          </option>
        ))}
      </select>
    </label>
  );
};

export const Cabecera = () => {
  const centro = usarCatalogos().data?.centros[0]?.nombre;
  return (
    <header className="border-b border-linea">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-7 gap-y-5 px-4 pt-5 pb-3 lg:px-7 lg:pt-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <img src="/logo-uc.svg" alt="UC Christus" width={189} height={21} />
          <p className="text-lg leading-tight font-bold text-morado lg:border-l lg:border-linea lg:pl-5">
            {NOMBRE}
            <span className="block text-sm font-medium text-texto-2">{centro ?? ' '}</span>
          </p>
        </div>
        <Navegacion />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-1 px-4 pb-2 max-lg:pt-2 lg:justify-end lg:px-7">
        <Reloj />
        <Secretaria />
        <MenuDemo />
      </div>
    </header>
  );
};
