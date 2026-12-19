import { Link, Navigate, Route, Routes } from 'react-router';
import { usarTitulo } from './comun/titulo';
import { Marco } from './marco/Marco';
import { PantallaAgenda } from './pantallas/agenda/PantallaAgenda';
import { PantallaCupos } from './pantallas/cupos/PantallaCupos';

const EnConstruccion = ({ vista }: { vista: string }) => {
  usarTitulo(vista);
  return (
    <>
      <h1 className="text-2xl font-semibold">{vista}</h1>
      <p className="mt-3">Esta vista está en construcción.</p>
    </>
  );
};

const NoExiste = () => {
  usarTitulo('Página no encontrada');
  return (
    <>
      <h1 className="text-2xl font-semibold">Esta página no existe</h1>
      <Link to="/agenda" className="mt-3 inline-flex min-h-11 items-center font-semibold text-morado underline underline-offset-4">
        Ir a la agenda
      </Link>
    </>
  );
};

/** Vistas de la aplicación; necesitan una demo. */
export const Rutas = () => (
  <Routes>
    <Route element={<Marco />}>
      <Route index element={<Navigate to="/agenda" replace />} />
      <Route path="agenda" element={<PantallaAgenda />} />
      <Route path="cupos/:cupoId?" element={<PantallaCupos />} />
      <Route path="panel" element={<EnConstruccion vista="Panel" />} />
      <Route path="recordatorios" element={<EnConstruccion vista="Recordatorios" />} />
      <Route path="*" element={<NoExiste />} />
    </Route>
  </Routes>
);
