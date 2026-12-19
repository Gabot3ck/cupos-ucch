import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Aviso } from '../comun/Aviso';
import { Boton } from '../comun/Boton';
import { Dialogo } from '../comun/Dialogo';
import { Icono } from '../comun/Icono';
import { usarDemo } from '../demo/contexto';

const Compartir = () => {
  const { demoId } = usarDemo();
  const enlace = `${location.origin}/demo/${demoId}`;
  // Sin HTTPS no existe el portapapeles, y el navegador puede negarlo: ambos casos terminan en error.
  const copiar = useMutation({ mutationFn: async () => navigator.clipboard.writeText(enlace), networkMode: 'always' });
  return (
    <section className="grid gap-3 border-b border-linea pb-5">
      <p>Quien abra el enlace verá esta misma demo, con los cambios de ambos.</p>
      <Boton onClick={() => copiar.mutate()} disabled={copiar.isPending} className="justify-self-start">
        <Icono nombre="compartir" />
        Compartir esta demo
      </Boton>
      {copiar.isSuccess ? <Aviso tipo="exito">Enlace copiado</Aviso> : null}
      {copiar.isError ? (
        <label className="grid gap-1 font-semibold">
          Copia este enlace
          <input
            readOnly
            value={enlace}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 rounded border border-texto-2 px-3 font-normal"
          />
        </label>
      ) : null}
    </section>
  );
};

const EmpezarDeNuevo = ({ alTerminar }: { alTerminar: () => void }) => {
  const { empezarDeNuevo } = usarDemo();
  const [confirmando, setConfirmando] = useState(false);
  const empezar = useMutation({ mutationFn: empezarDeNuevo, onSuccess: alTerminar, networkMode: 'always' });
  if (!confirmando) {
    return (
      <Boton variante="secundario" onClick={() => setConfirmando(true)} className="mt-5">
        Empezar de nuevo
      </Boton>
    );
  }
  return (
    <section className="mt-5 grid gap-3">
      <p>Se creará otra demo con los datos originales. La actual sigue disponible en su enlace.</p>
      {empezar.error ? <Aviso tipo="error">{empezar.error.message}</Aviso> : null}
      <div className="flex flex-wrap gap-3">
        <Boton autoFocus disabled={empezar.isPending} onClick={() => empezar.mutate()}>
          Sí, empezar de nuevo
        </Boton>
        <Boton variante="secundario" onClick={() => setConfirmando(false)}>
          Seguir en esta
        </Boton>
      </div>
    </section>
  );
};

export const MenuDemo = () => {
  const [abierto, setAbierto] = useState(false);
  const navegar = useNavigate();
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex min-h-11 items-center gap-2 rounded px-2 font-semibold text-morado hover:bg-halo"
      >
        <Icono nombre="compartir" className="size-5 text-azul" />
        Esta demo
      </button>
      <Dialogo titulo="Esta demo" abierto={abierto} alCerrar={() => setAbierto(false)}>
        <Compartir />
        <EmpezarDeNuevo
          alTerminar={() => {
            setAbierto(false);
            void navegar('/agenda');
          }}
        />
      </Dialogo>
    </>
  );
};
