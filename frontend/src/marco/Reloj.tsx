import { useState, type FormEvent } from 'react';
import type { HoraLocal } from '@cupos/compartido';
import { usarAdelantarReloj, usarReloj } from '../api/consultas';
import { Aviso } from '../comun/Aviso';
import { Boton } from '../comun/Boton';
import { Dialogo } from '../comun/Dialogo';
import { diaCorto, fechaDe, hora, sumarMinutos } from '../comun/fechas';
import { Icono } from '../comun/Icono';
import { usarDemo } from '../demo/contexto';

/** Hora simulada de la demo, y el diálogo para adelantarla. */
export const Reloj = () => {
  const { ahora } = usarDemo();
  const maximo = usarReloj().data?.maximo;
  const adelantar = usarAdelantarReloj();
  const [abierto, setAbierto] = useState(false);

  const abrir = () => {
    adelantar.reset();
    setAbierto(true);
  };
  const ir = (destino: HoraLocal) => adelantar.mutate(destino, { onSuccess: () => setAbierto(false) });
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const destino = new FormData(e.currentTarget).get('destino');
    if (typeof destino === 'string' && destino !== '') ir(destino);
  };
  const accesos = [
    { texto: '+1 hora', destino: sumarMinutos(ahora, 60) },
    { texto: 'Mañana 09:00', destino: `${fechaDe(sumarMinutos(ahora, 24 * 60))}T09:00` },
  ];

  return (
    <>
      <button type="button" onClick={abrir} className="-ml-2 flex min-h-11 items-center gap-2 rounded px-2 font-semibold text-morado hover:bg-halo">
        <Icono nombre="reloj" className="size-5 text-azul" />
        <span>
          <span className="font-normal text-texto">Hora simulada </span>
          {`${diaCorto(ahora)}, ${hora(ahora)}`}
        </span>
      </button>
      <Dialogo titulo="Adelantar la hora simulada" abierto={abierto} alCerrar={() => setAbierto(false)}>
        <p className="mb-5">La hora solo avanza. Para volver atrás, empieza una demo nueva.</p>
        {adelantar.error ? (
          <div className="mb-5">
            <Aviso tipo="error">{adelantar.error.message}</Aviso>
          </div>
        ) : null}
        <div className="mb-6 flex flex-wrap gap-3">
          {accesos.map(({ texto, destino }) => (
            <Boton
              key={texto}
              variante="secundario"
              disabled={adelantar.isPending || maximo === undefined || destino > maximo}
              onClick={() => ir(destino)}
            >
              {texto}
            </Boton>
          ))}
        </div>
        <form onSubmit={enviar} className="flex flex-wrap items-end gap-3">
          <label className="grid grow gap-1 font-semibold">
            Día y hora
            <input
              type="datetime-local"
              name="destino"
              required
              defaultValue={ahora}
              min={ahora}
              max={maximo}
              className="min-h-11 rounded border border-texto-2 px-3 font-normal"
            />
          </label>
          <Boton type="submit" disabled={adelantar.isPending}>
            Ir a esa hora
          </Boton>
        </form>
      </Dialogo>
    </>
  );
};
