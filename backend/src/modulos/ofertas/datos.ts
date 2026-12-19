import type { FiltroOfertas, HoraLocal, OfertaHistorial, Respuesta } from '@cupos/compartido';
import type { Consulta } from '../../db/pool.js';

type FilaOferta = Omit<OfertaHistorial, 'creadaReal' | 'estado'> & { readonly creadaReal: Date; readonly salioConCita: string | null };

/** Historial de ofertas, de la más reciente a la más antigua (el id uuidv7 sigue el orden de creación). */
export const leerOfertas = async (c: Consulta, demoId: string, filtro: FiltroOfertas = {}): Promise<readonly OfertaHistorial[]> =>
  (
    await c.query<FilaOferta>(
      `select o.id as "ofertaId", o.cupo_id as "cupoId", o.paciente_id as "pacienteId", o.secretaria_id as "secretariaId",
         o.creada_sim as "creadaSim", o.creada_real as "creadaReal", r.respuesta,
         r.respondida_sim as "respondidaSim", r.secretaria_id as "respondidaPor", l.salio_con_cita as "salioConCita"
       from ofertas o
       join lista_espera l on l.demo_id = o.demo_id and l.paciente_id = o.paciente_id
       left join respuestas_oferta r on r.demo_id = o.demo_id and r.oferta_id = o.id
       where o.demo_id = $1
         and ($2::text is null or o.cupo_id = $2)
         and ($3::text is null or o.paciente_id = $3)
         and ($4::text is null or r.respuesta = $4)
       order by o.id desc`,
      [demoId, filtro.cupoId ?? null, filtro.pacienteId ?? null, filtro.respuesta ?? null],
    )
  ).rows.map(({ salioConCita, creadaReal, ...o }) => ({
    ...o,
    creadaReal: creadaReal.toISOString(),
    estado: o.respuesta ?? (salioConCita === null ? 'pendiente' : 'sin_efecto'),
  }));

/** Ofertas sin responder de cupos que aún no comienzan. */
export const ofertasAbiertas = async (
  c: Consulta,
  demoId: string,
  ahora: HoraLocal,
): Promise<readonly { readonly cupoId: string; readonly pacienteId: string }[]> =>
  (
    await c.query<{ cupoId: string; pacienteId: string }>(
      `select o.cupo_id as "cupoId", o.paciente_id as "pacienteId"
       from ofertas o
       join citas c on c.demo_id = o.demo_id and c.cita_id = o.cupo_id
       where o.demo_id = $1 and c.inicio > $2
         and not exists (select 1 from respuestas_oferta r where r.demo_id = o.demo_id and r.oferta_id = o.id)`,
      [demoId, ahora],
    )
  ).rows;

export const buscarOferta = async (
  c: Consulta,
  demoId: string,
  ofertaId: string,
): Promise<{ readonly cupoId: string; readonly pacienteId: string } | undefined> =>
  (
    await c.query<{ cupoId: string; pacienteId: string }>(
      'select cupo_id as "cupoId", paciente_id as "pacienteId" from ofertas where demo_id = $1 and id = $2',
      [demoId, ofertaId],
    )
  ).rows[0];

export const insertarOferta = async (
  c: Consulta,
  demoId: string,
  o: { readonly cupoId: string; readonly pacienteId: string; readonly secretariaId: string; readonly creadaSim: HoraLocal },
): Promise<string> =>
  (
    await c.query<{ id: string }>(
      `insert into ofertas (demo_id, cupo_id, paciente_id, secretaria_id, creada_sim)
       values ($1, $2, $3, $4, $5) returning id`,
      [demoId, o.cupoId, o.pacienteId, o.secretariaId, o.creadaSim],
    )
  ).rows[0]!.id;

export const insertarRespuesta = async (
  c: Consulta,
  demoId: string,
  r: { readonly ofertaId: string; readonly respuesta: Respuesta; readonly secretariaId: string; readonly respondidaSim: HoraLocal },
): Promise<void> => {
  await c.query(
    `insert into respuestas_oferta (demo_id, oferta_id, respuesta, secretaria_id, respondida_sim)
     values ($1, $2, $3, $4, $5)`,
    [demoId, r.ofertaId, r.respuesta, r.secretariaId, r.respondidaSim],
  );
};

/** Toma el siguiente número de cita de la demo: CIT-1001, CIT-1002… */
export const tomarIdCita = async (c: Consulta, demoId: string): Promise<string> => {
  const { rows } = await c.query<{ n: number }>(
    'update demos set siguiente_cita = siguiente_cita + 1 where id = $1 returning siguiente_cita - 1 as n',
    [demoId],
  );
  return `CIT-${rows[0]!.n}`;
};

/** Código N°231 de la cita que nace de la lista de espera: primera consulta. */
const PRIMERA_CONSULTA = 1;

/** Crea la cita de quien aceptó, con el horario, profesional, box y centro del cupo, y la saca de la lista. */
export const crearCitaDesdeCupo = async (
  c: Consulta,
  demoId: string,
  x: { readonly citaId: string; readonly cupoId: string; readonly pacienteId: string },
): Promise<void> => {
  await c.query(
    `insert into citas (demo_id, cita_id, inicio, duracion_min, profesional_id, box, especialidad_codigo,
       tipo_consulta_codigo, paciente_id, tipo_identificador, estado, centro_id, cupo_origen_id)
     select c.demo_id, $2, c.inicio, c.duracion_min, c.profesional_id, c.box, c.especialidad_codigo,
       $5, l.paciente_id, l.tipo_identificador, 'agendada', c.centro_id, c.cita_id
     from citas c
     join lista_espera l on l.demo_id = c.demo_id and l.paciente_id = $4
     where c.demo_id = $1 and c.cita_id = $3`,
    [demoId, x.citaId, x.cupoId, x.pacienteId, PRIMERA_CONSULTA],
  );
  await c.query('update lista_espera set salio_con_cita = $3 where demo_id = $1 and paciente_id = $2', [demoId, x.pacienteId, x.citaId]);
};
