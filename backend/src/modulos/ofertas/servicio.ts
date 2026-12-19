import type pg from 'pg';
import type { FiltroOfertas, ListaOfertas, NuevaOferta, NuevaRespuesta, OfertaCreada, OfertaHistorial, RespuestaRegistrada } from '@cupos/compartido';
import { conTransaccion, type Consulta } from '../../db/pool.js';
import { exito, fallo, type Resultado } from '../../dominio/resultado.js';
import type { DemoActual } from '../../http/openapi.js';
import { validarSecretaria } from '../catalogos/datos.js';
import { insertarCambioEstado } from '../citas/datos.js';
import { bloquearCupo, bloquearPersona } from '../cupos/datos.js';
import { validarNuevaOferta } from '../cupos/dominio/estado-cupo.js';
import { cargarCupo, cupoNoExiste } from '../cupos/servicio.js';
import { buscarOferta, crearCitaDesdeCupo, insertarOferta, insertarRespuesta, leerOfertas, tomarIdCita } from './datos.js';
import { validarRespuesta } from './dominio/respuesta.js';

// Bloqueos: siempre primero el cupo y después la persona, para que dos
// secretarias no se bloqueen entre sí. Los datos se leen después de bloquear.

export const listarOfertas = async (pool: pg.Pool, demo: DemoActual, filtro: FiltroOfertas): Promise<Resultado<ListaOfertas>> =>
  exito({ ofertas: [...(await leerOfertas(pool, demo.id, filtro))] });

const leerOferta = async (c: Consulta, demoId: string, cupoId: string, ofertaId: string): Promise<OfertaHistorial> =>
  (await leerOfertas(c, demoId, { cupoId })).find((o) => o.ofertaId === ofertaId)!;

/** R3 a R5: ofrece el cupo a la primera persona elegible, si es la que muestra la pantalla. */
export const ofrecer = (
  pool: pg.Pool,
  demo: DemoActual,
  cupoId: string,
  { secretariaId, pacienteEsperado }: NuevaOferta,
): Promise<Resultado<OfertaCreada>> =>
  conTransaccion(pool, async (c) => {
    const secretaria = await validarSecretaria(c, secretariaId);
    if (!secretaria.ok) return secretaria;
    if (!(await bloquearCupo(c, demo.id, cupoId))) return cupoNoExiste(cupoId);
    // Si la persona ya salió de la lista, la validación informa a quién corresponde ahora.
    await bloquearPersona(c, demo.id, pacienteEsperado);
    const cargado = await cargarCupo(c, demo, cupoId);
    if (!cargado.ok) return cargado;
    const { cupo, candidatos } = cargado.valor;
    const primero = validarNuevaOferta({ estado: cupo.estado, primero: candidatos.elegibles[0], pacienteEsperado });
    if (!primero.ok) return primero;

    const { pacienteId } = primero.valor;
    const ofertaId = await insertarOferta(c, demo.id, { cupoId, pacienteId, secretariaId, creadaSim: demo.ahora });
    return exito({ oferta: await leerOferta(c, demo.id, cupoId, ofertaId) });
  });

/** Ofrece a la siguiente persona elegible; null si no queda nadie. */
const ofrecerALaSiguiente = async (c: Consulta, demo: DemoActual, cupoId: string, secretariaId: string): Promise<OfertaHistorial | null> => {
  for (;;) {
    const cargado = await cargarCupo(c, demo, cupoId);
    const primero = cargado.ok ? cargado.valor.candidatos.elegibles[0] : undefined;
    if (primero === undefined) return null;
    const { pacienteId } = primero;
    // Si salió de la lista mientras se esperaba el bloqueo, se recalcula sin ella.
    if (!(await bloquearPersona(c, demo.id, pacienteId))) continue;
    const ofertaId = await insertarOferta(c, demo.id, { cupoId, pacienteId, secretariaId, creadaSim: demo.ahora });
    return leerOferta(c, demo.id, cupoId, ofertaId);
  }
};

/** R5: registra la respuesta y, en la misma transacción, crea la cita o la oferta siguiente. */
export const responder = (
  pool: pg.Pool,
  demo: DemoActual,
  ofertaId: string,
  { respuesta, secretariaId }: NuevaRespuesta,
): Promise<Resultado<RespuestaRegistrada>> =>
  conTransaccion(pool, async (c) => {
    const secretaria = await validarSecretaria(c, secretariaId);
    if (!secretaria.ok) return secretaria;
    const referencia = await buscarOferta(c, demo.id, ofertaId);
    if (!referencia) {
      return fallo({
        codigo: 'OFERTA_NO_EXISTE',
        regla: 'ENTRADA',
        mensaje: 'Esta oferta no existe en esta demo. Actualiza la pantalla.',
        http: 404,
      });
    }
    const { cupoId, pacienteId } = referencia;
    await bloquearCupo(c, demo.id, cupoId);
    if (respuesta === 'acepta') await bloquearPersona(c, demo.id, pacienteId);

    const cargado = await cargarCupo(c, demo, cupoId);
    if (!cargado.ok) return cargado;
    const oferta = cargado.valor.ofertas.find((o) => o.ofertaId === ofertaId)!;
    const valida = validarRespuesta({
      respuesta,
      yaRespondida: oferta.respuesta !== null,
      sinEfecto: oferta.estado === 'sin_efecto',
      inicio: cargado.valor.cupo.inicio,
      ahora: demo.ahora,
    });
    if (!valida.ok) return valida;
    await insertarRespuesta(c, demo.id, { ofertaId, respuesta, secretariaId, respondidaSim: demo.ahora });

    let citaCreada: string | null = null;
    if (respuesta === 'acepta') {
      citaCreada = await tomarIdCita(c, demo.id);
      await crearCitaDesdeCupo(c, demo.id, { citaId: citaCreada, cupoId, pacienteId });
      await insertarCambioEstado(c, demo.id, citaCreada, { de: null, a: 'agendada', motivo: null, secretariaId, enSim: demo.ahora });
    }
    const siguienteOferta = valida.valor.pasarASiguiente ? await ofrecerALaSiguiente(c, demo, cupoId, secretariaId) : null;
    return exito({ oferta: await leerOferta(c, demo.id, cupoId, ofertaId), siguienteOferta, citaCreada });
  });
