import { useState } from 'react';
import type { CitaAgenda, EstadoCita } from '@cupos/compartido';
import { usarAgenda, usarCatalogos } from '../../api/consultas';
import { Boton } from '../../comun/Boton';
import { diaValido, usarBusqueda } from '../../comun/busqueda';
import { Carga } from '../../comun/Carga';
import { FallaDeCarga } from '../../comun/FallaDeCarga';
import { diaLargo, fechaDe } from '../../comun/fechas';
import { usarPantallaAncha } from '../../comun/pantalla';
import { Selector } from '../../comun/Selector';
import { SelectorDia } from '../../comun/SelectorDia';
import { ESTADO_CITA } from '../../comun/textos';
import { usarTitulo } from '../../comun/titulo';
import { usarDemo } from '../../demo/contexto';
import { DialogoCita, type CitaElegida } from './DialogoCita';
import { filtrarCitas } from './filtros';
import { Grilla, ListaPorHora } from './Grilla';
import { TarjetaCita } from './TarjetaCita';

const esEstado = (x: string | null): x is EstadoCita => x !== null && x in ESTADO_CITA;

export const PantallaAgenda = () => {
  usarTitulo('Agenda');
  const { ahora } = usarDemo();
  const [busqueda, cambiar] = usarBusqueda();
  const fecha = diaValido(busqueda.get('fecha')) ?? fechaDe(ahora);
  const estado = busqueda.get('estado');
  const filtros = {
    profesional: busqueda.get('profesional') ?? '',
    box: busqueda.get('box') ?? '',
    estado: esEstado(estado) ? estado : '',
  } as const;

  const consulta = usarAgenda(fecha);
  const catalogos = usarCatalogos().data;
  const ancha = usarPantallaAncha();
  const [elegida, setElegida] = useState<CitaElegida | null>(null);
  const [mensaje, setMensaje] = useState('');

  const alTerminar = (cita: CitaAgenda) => {
    setElegida(null);
    setMensaje(`${cita.pacienteId}: ${ESTADO_CITA[cita.estado]}`);
  };
  const tarjeta = (cita: CitaAgenda, conBox: boolean) => (
    <TarjetaCita key={cita.citaId} cita={cita} conBox={conBox} alElegir={setElegida} alTerminar={alTerminar} />
  );

  const contenido = () => {
    const citas = consulta.data?.citas;
    if (!citas) return consulta.error ? <FallaDeCarga consulta={consulta} /> : <Carga texto="Cargando la agenda…" />;
    if (citas.length === 0) return <p>No hay citas este día.</p>;
    const visibles = filtrarCitas(citas, { profesionalId: filtros.profesional, box: filtros.box, estado: filtros.estado || undefined });
    if (visibles.length === 0) {
      return (
        <div className="grid justify-items-start gap-3">
          <p>Sin citas con estos filtros.</p>
          <Boton variante="secundario" onClick={() => cambiar({ profesional: '', box: '', estado: '' })}>
            Quitar filtros
          </Boton>
        </div>
      );
    }
    const Vista = ancha ? Grilla : ListaPorHora;
    return <Vista citas={visibles} tarjeta={tarjeta} columnas={new Set(citas.map((c) => c.box)).size} />;
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">Agenda del {diaLargo(fecha)}</h1>
      <div className="mt-4 mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
        <SelectorDia fecha={fecha} alElegir={(dia) => cambiar({ fecha: dia })} />
        <div className="flex flex-wrap gap-x-5 gap-y-3 lg:ml-auto">
          <Selector nombre="Profesional" vacio="Todos" valor={filtros.profesional} alElegir={(v) => cambiar({ profesional: v })}>
            {catalogos?.profesionales.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id}
              </option>
            ))}
          </Selector>
          <Selector nombre="Box" vacio="Todos" valor={filtros.box} alElegir={(v) => cambiar({ box: v })}>
            {catalogos?.boxes.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Selector>
          <Selector nombre="Estado" vacio="Todos" valor={filtros.estado} alElegir={(v) => cambiar({ estado: v })}>
            {Object.entries(ESTADO_CITA).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </Selector>
        </div>
      </div>
      <p role="status" className="sr-only">
        {mensaje}
      </p>
      {contenido()}
      <DialogoCita elegida={elegida} alCerrar={() => setElegida(null)} alTerminar={alTerminar} />
    </>
  );
};
