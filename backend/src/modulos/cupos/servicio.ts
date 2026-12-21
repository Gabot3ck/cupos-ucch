import type pg from 'pg';
import type { CandidatosCupo, CupoResumen, ListaCupos, OfertaHistorial } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';
import { exito, fallo, type Resultado } from '../../dominio/resultado.js';
import type { DemoActual } from '../../http/openapi.js';
import { leerOfertas, ofertasAbiertas } from '../ofertas/datos.js';
import { citasActivasEntre, leerCupos, listaEnEspera, ofrecidosEnCuposAnteriores, respuestasNegativas } from './datos.js';
import { calcularCandidatos, type Candidatos } from './dominio/candidatos.js';
import { fechaDe } from '../../dominio/tiempo.js';
import { estadoCupo } from './dominio/estado-cupo.js';
import { explicarPrimero } from './dominio/explicacion.js';

export type CupoCargado = {
  readonly cupo: CupoResumen;
  readonly candidatos: Candidatos;
  readonly ofertas: readonly OfertaHistorial[];
};

export const cupoNoExiste = (cupoId: string): Resultado<never> =>
  fallo({
    codigo: 'CUPO_NO_EXISTE',
    regla: 'ENTRADA',
    mensaje: `El cupo ${cupoId} no existe en esta demo. Actualiza la lista de cupos.`,
    http: 404,
  });

/** Carga los cupos con una cantidad fija de consultas y calcula su estado y sus candidatos. */
const cargarCupos = async (c: Consulta, demo: DemoActual, cupoId: string | null = null): Promise<readonly CupoCargado[]> => {
  const filas = await leerCupos(c, demo.id, cupoId);
  const [primera] = filas;
  if (primera === undefined) return [];
  // Las horas locales se ordenan igual como texto que como hora.
  const hasta = filas.reduce((max, f) => (f.fin > max ? f.fin : max), primera.fin);
  const lista = await listaEnEspera(c, demo.id, [...new Set(filas.map((f) => f.especialidadCodigo))]);
  const citasActivas = await citasActivasEntre(c, demo.id, primera.inicio, hasta);
  const ofertas = await leerOfertas(c, demo.id, cupoId === null ? {} : { cupoId });
  const abiertas = await ofertasAbiertas(c, demo.id, demo.ahora);
  const anteriores = await ofrecidosEnCuposAnteriores(c, demo.id, cupoId);
  const negativas = await respuestasNegativas(c, demo.id);

  return filas.map((fila) => {
    const propias = ofertas.filter((o) => o.cupoId === fila.cupoId);
    const candidatos = calcularCandidatos({
      cupo: { ...fila, citaId: fila.cupoId },
      lista,
      citasActivas,
      yaOfrecidos: propias.map((o) => o.pacienteId),
      ofrecidosEsaHora: anteriores.filter((x) => x.cupoId === fila.cupoId).map((x) => x.pacienteId),
      conOfertaAbierta: abiertas.filter((o) => o.cupoId !== fila.cupoId).map((o) => o.pacienteId),
      respuestasEseDia: negativas.filter((x) => x.cupoId !== fila.cupoId && fechaDe(x.inicio) === fechaDe(fila.inicio)),
      ahora: demo.ahora,
    });
    const abierta = propias.find((o) => o.estado === 'pendiente');
    const estado = estadoCupo({
      inicio: fila.inicio,
      ahora: demo.ahora,
      ofertas: propias.map((o) => ({ ...o, sinEfecto: o.estado === 'sin_efecto' })),
      quedanCandidatos: candidatos.elegibles.length > 0,
    });
    return {
      cupo: { ...fila, estado, ofertaAbierta: abierta ? { ofertaId: abierta.ofertaId, pacienteId: abierta.pacienteId } : null },
      candidatos,
      ofertas: propias,
    };
  });
};

export const cargarCupo = async (c: Consulta, demo: DemoActual, cupoId: string): Promise<Resultado<CupoCargado>> => {
  const [cargado] = await cargarCupos(c, demo, cupoId);
  return cargado ? exito(cargado) : cupoNoExiste(cupoId);
};

export const listarCupos = async (pool: pg.Pool, demo: DemoActual): Promise<Resultado<ListaCupos>> =>
  exito({ cupos: (await cargarCupos(pool, demo)).map((x) => x.cupo) });

export const verCandidatos = async (pool: pg.Pool, demo: DemoActual, cupoId: string): Promise<Resultado<CandidatosCupo>> => {
  const r = await cargarCupo(pool, demo, cupoId);
  if (!r.ok) return r;
  const { cupo, candidatos, ofertas } = r.valor;
  return exito({
    cupo,
    elegibles: [...candidatos.elegibles],
    saltados: [...candidatos.saltados],
    explicacion: explicarPrimero(candidatos),
    ofertas: [...ofertas],
  });
};
