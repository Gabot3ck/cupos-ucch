import type pg from 'pg';
import type { Agenda, CambioEstado, CambioEstadoHecho, CitaAgenda, Fecha, LlegadaHecha } from '@cupos/compartido';
import { conTransaccion, type Consulta } from '../../db/pool.js';
import { exito, fallo, type Resultado } from '../../dominio/resultado.js';
import { fechaDe } from '../../dominio/tiempo.js';
import type { DemoActual } from '../../http/openapi.js';
import { validarSecretaria } from '../catalogos/datos.js';
import { bloquearCita, citasDelDia, fechasNoAsistio, insertarCupo, registrarTransicion, type FilaCita } from './datos.js';
import { accionesPermitidas, validarCambio, validarLlegada } from './dominio/estados.js';
import { liberaCupo } from './dominio/liberacion.js';
import { evaluarRiesgo } from './dominio/riesgo.js';

/** Agrega a cada cita el riesgo (R7) y las acciones permitidas (R1) a la hora de la demo. */
const presentar = async (c: Consulta, demo: DemoActual, citas: readonly FilaCita[]): Promise<CitaAgenda[]> => {
  const inasistencias = await fechasNoAsistio(c, demo.id, [...new Set(citas.map((x) => x.pacienteId))]);
  return citas.map((cita) => ({
    ...cita,
    riesgo: evaluarRiesgo(inasistencias.get(cita.pacienteId) ?? [], demo.ahora),
    acciones: [...accionesPermitidas(cita, demo.ahora)],
  }));
};

const presentarUna = async (c: Consulta, demo: DemoActual, cita: FilaCita): Promise<CitaAgenda> =>
  (await presentar(c, demo, [cita]))[0]!;

export const verAgenda = async (pool: pg.Pool, demo: DemoActual, fecha: Fecha = fechaDe(demo.ahora)): Promise<Resultado<Agenda>> =>
  exito({ fecha, citas: await presentar(pool, demo, await citasDelDia(pool, demo.id, fecha)) });

/** Valida la secretaria y bloquea la cita: lo que toda escritura sobre una cita hace primero. */
const abrirCita = async (c: Consulta, demo: DemoActual, citaId: string, secretariaId: string): Promise<Resultado<FilaCita>> => {
  const secretaria = await validarSecretaria(c, secretariaId);
  if (!secretaria.ok) return secretaria;
  const cita = await bloquearCita(c, demo.id, citaId);
  return cita
    ? exito(cita)
    : fallo({
        codigo: 'CITA_NO_EXISTE',
        regla: 'ENTRADA',
        mensaje: `La cita ${citaId} no existe en esta demo. Actualiza la agenda.`,
        http: 404,
      });
};

/** R1 y R2: cambia el estado de una cita y, si se cancela con margen, libera su cupo. */
export const cambiarEstado = (
  pool: pg.Pool,
  demo: DemoActual,
  citaId: string,
  { estado, secretariaId, motivo }: CambioEstado,
): Promise<Resultado<CambioEstadoHecho>> =>
  conTransaccion(pool, async (c) => {
    const cita = await abrirCita(c, demo, citaId, secretariaId);
    if (!cita.ok) return cita;
    const cambio = validarCambio(cita.valor, estado, demo.ahora);
    if (!cambio.ok) return cambio;

    const transicion = { de: cita.valor.estado, a: estado, motivo: motivo ?? null, secretariaId, enSim: demo.ahora };
    await registrarTransicion(c, demo.id, citaId, transicion);
    const cupoLiberado = estado === 'cancelada' && liberaCupo(cita.valor.inicio, demo.ahora);
    if (cupoLiberado) await insertarCupo(c, demo.id, citaId, demo.ahora);

    return exito({
      cita: await presentarUna(c, demo, { ...cita.valor, estado }),
      cupoLiberado,
      cupoId: cupoLiberado ? citaId : null,
    });
  });

/** Registra la llegada; si la cita no estaba confirmada, deja también la confirmación. */
export const registrarLlegada = (
  pool: pg.Pool,
  demo: DemoActual,
  citaId: string,
  secretariaId: string,
): Promise<Resultado<LlegadaHecha>> =>
  conTransaccion(pool, async (c) => {
    const cita = await abrirCita(c, demo, citaId, secretariaId);
    if (!cita.ok) return cita;
    const pasos = validarLlegada(cita.valor, demo.ahora);
    if (!pasos.ok) return pasos;

    let actual = cita.valor;
    for (const a of pasos.valor) {
      await registrarTransicion(c, demo.id, citaId, { de: actual.estado, a, motivo: null, secretariaId, enSim: demo.ahora });
      actual = { ...actual, estado: a };
    }
    return exito({ cita: await presentarUna(c, demo, actual) });
  });
