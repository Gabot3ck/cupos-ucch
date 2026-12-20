import { Link, Navigate, Route, Routes } from 'react-router';
import { usarTitulo } from './comun/titulo';
import { Marco } from './marco/Marco';
import { PantallaAgenda } from './pantallas/agenda/PantallaAgenda';
import { PantallaCupos } from './pantallas/cupos/PantallaCupos';
import { PantallaPanel } from './pantallas/panel/PantallaPanel';
import { PantallaRecordatorios } from './pantallas/recordatorios/PantallaRecordatorios';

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
      <Route path="panel" element={<PantallaPanel />} />
      <Route path="recordatorios" element={<PantallaRecordatorios />} />
      <Route path="*" element={<NoExiste />} />
    </Route>
  </Routes>
);
