import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { guardarDemo } from './almacen';
import { CLAVE_SESION } from './ProveedorDemo';

/** Ruta del enlace compartido: entra a esa demo y abre la agenda. */
export const EntrarADemo = () => {
  const { demoId = '' } = useParams();
  const cliente = useQueryClient();
  const navegar = useNavigate();
  useEffect(() => {
    guardarDemo(demoId);
    cliente.setQueryData(CLAVE_SESION, demoId);
    void navegar('/agenda', { replace: true });
  }, [demoId, cliente, navegar]);
  return null;
};
