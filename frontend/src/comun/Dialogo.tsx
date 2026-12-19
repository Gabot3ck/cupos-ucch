import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icono } from './Icono';

type Props = { readonly titulo: string; readonly abierto: boolean; readonly alCerrar: () => void; readonly children: ReactNode };

/** Diálogo nativo: retiene el foco, cierra con Escape y devuelve el foco a quien lo abrió. */
export const Dialogo = ({ titulo, abierto, alCerrar, children }: Props) => {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo || dialogo.open === abierto) return;
    if (abierto) dialogo.showModal();
    else dialogo.close();
  }, [abierto]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg bg-white p-6 text-texto backdrop:bg-black/50"
    >
      {abierto ? (
        <>
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={idTitulo} className="pt-2 text-xl font-semibold text-morado">
              {titulo}
            </h2>
            <button type="button" onClick={alCerrar} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-halo">
              <Icono nombre="cerrar" />
              <span className="sr-only">Cerrar</span>
            </button>
          </div>
          {children}
        </>
      ) : null}
    </dialog>
  );
};
