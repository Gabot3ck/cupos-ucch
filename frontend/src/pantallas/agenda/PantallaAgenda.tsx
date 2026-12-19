import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { CitaAgenda, EstadoCita } from '@cupos/compartido';
import { usarAgenda, usarCatalogos } from '../../api/consultas';
import { Boton } from '../../comun/Boton';
import { Carga } from '../../comun/Carga';
import { FallaDeCarga } from '../../comun/FallaDeCarga';
import { DIAS_AGENDA, diaCorto, diaLargo, fechaDe } from '../../comun/fechas';
import { usarPantallaAncha } from '../../comun/pantalla';
import { ESTADO_CITA } from '../../comun/textos';
import { usarTitulo } from '../../comun/titulo';
import { usarDemo } from '../../demo/contexto';
import { DialogoCita, type CitaElegida } from './DialogoCita';
import { filtrarCitas } from './filtros';
import { Grilla, ListaPorHora } from './Grilla';
import { TarjetaCita } from './TarjetaCita';

const FILTROS = ['profesional', 'box', 'estado'] as const;
type Filtro = (typeof FILTROS)[number];

const esEstado = (x: string | null): x is EstadoCita => x !== null && x in ESTADO_CITA;

const Selector = ({ nombre, valor, alElegir, children }: { nombre: string; valor: string; alElegir: (v: string) => void; children: ReactNode }) => (
  <label className="grid gap-0.5 text-sm text-texto-2">
    {nombre}
    <select
      value={valor}
      onChange={(e) => alElegir(e.target.value)}
      className="min-h-11 border-b border-texto-2 bg-white pr-2 text-base font-medium text-texto"
    >
      <option value="">Todos</option>
      {children}
    </select>
  </label>
);

export const PantallaAgenda = () => {
  usarTitulo('Agenda');
  const { ahora } = usarDemo();
  const [busqueda, setBusqueda] = useSearchParams();
  const pedida = busqueda.get('fecha');
  const fecha = pedida && DIAS_AGENDA.includes(pedida) ? pedida : fechaDe(ahora);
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

  const cambiar = (cambios: Partial<Record<Filtro | 'fecha', string>>) =>
    setBusqueda(
      (previa) => {
        const nueva = new URLSearchParams(previa);
        for (const [clave, valor] of Object.entries(cambios)) {
          if (valor) nueva.set(clave, valor);
          else nueva.delete(clave);
        }
        return nueva;
      },
      { replace: true },
    );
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
    return <Vista citas={visibles} tarjeta={tarjeta} />;
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">Agenda del {diaLargo(fecha)}</h1>
      <div className="mt-4 mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
        <div role="group" aria-label="Día" className="flex flex-wrap gap-2">
          {DIAS_AGENDA.map((dia) => (
            <button
              key={dia}
              type="button"
              aria-pressed={dia === fecha}
              aria-label={diaLargo(dia)}
              onClick={() => cambiar({ fecha: dia })}
              className="min-h-11 rounded-full border border-azul px-4 font-medium hover:bg-halo aria-pressed:border-morado aria-pressed:bg-morado aria-pressed:text-white"
            >
              {diaCorto(dia)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-3 lg:ml-auto">
          <Selector nombre="Profesional" valor={filtros.profesional} alElegir={(v) => cambiar({ profesional: v })}>
            {catalogos?.profesionales.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id}
              </option>
            ))}
          </Selector>
          <Selector nombre="Box" valor={filtros.box} alElegir={(v) => cambiar({ box: v })}>
            {catalogos?.boxes.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Selector>
          <Selector nombre="Estado" valor={filtros.estado} alElegir={(v) => cambiar({ estado: v })}>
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
