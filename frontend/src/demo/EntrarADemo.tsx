import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { opcionesReloj } from '../api/consultas';
import { Boton } from '../comun/Boton';
import { Carga } from '../comun/Carga';
import { FallaDeCarga } from '../comun/FallaDeCarga';
import { esIdDemo, guardarDemo, leerDemo } from './almacen';
import { DemoNoExiste, faltaLaDemo, PantallaSola } from './pantallas';
import { CLAVE_SESION } from './ProveedorDemo';

/**
 * Ruta del enlace compartido: entra a esa demo y abre la agenda. La demo propia se
 * reemplaza solo si la del enlace existe; un enlace dañado no la pierde.
 */
export const EntrarADemo = () => {
  const { demoId = '' } = useParams();
  const valido = esIdDemo(demoId);
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const reloj = useQuery(opcionesReloj(valido ? demoId : undefined));
  const existe = reloj.data !== undefined;
  useEffect(() => {
    if (!existe) return;
    guardarDemo(demoId);
    cliente.setQueryData(CLAVE_SESION, demoId);
    void navegar('/agenda', { replace: true });
  }, [existe, demoId, cliente, navegar]);

  if (!valido || faltaLaDemo(reloj.error)) {
    return (
      <DemoNoExiste>
        <Boton onClick={() => void navegar('/agenda', { replace: true })}>
          {leerDemo() ? 'Volver a mi demo' : 'Empezar una demo nueva'}
        </Boton>
      </DemoNoExiste>
    );
  }
  return (
    <PantallaSola>
      {reloj.error ? (
        <>
          <h1 className="text-2xl font-semibold">No se pudo abrir la demo</h1>
          <FallaDeCarga consulta={reloj} />
        </>
      ) : (
        <Carga texto="Abriendo la demo…" />
      )}
    </PantallaSola>
  );
};
