import { readFileSync } from 'node:fs';
import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import type { RequestHandler, Router } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { ErrorApi, type HoraLocal } from '@cupos/compartido';
import type { Resultado } from '../dominio/resultado.js';
import { responderError } from './errores.js';

/** La demo de la petición, cargada desde la cabecera X-Demo-Id. */
export type DemoActual = { readonly id: string; readonly ahora: HoraLocal };

/** Lo que cada módulo necesita para declarar sus rutas. */
export type ContextoRutas = {
  readonly router: Router;
  readonly registro: OpenAPIRegistry;
  readonly pool: pg.Pool;
  /** Middleware que valida X-Demo-Id y deja la demo en res.locals.demo. */
  readonly cargarDemo: RequestHandler;
};

type CodigoError = 400 | 404 | 409 | 429 | 503;

export type DefinicionRuta<P, Q, B, R> = {
  readonly metodo: 'get' | 'post' | 'put';
  /** Ruta al estilo Express, ej. '/api/citas/:id/estado'. */
  readonly ruta: string;
  readonly resumen: string;
  readonly etiqueta: string;
  readonly conDemo: boolean;
  readonly params?: z.ZodType<P>;
  readonly query?: z.ZodType<Q>;
  readonly cuerpo?: z.ZodType<B>;
  readonly respuesta: z.ZodType<R>;
  readonly estadoExito?: 200 | 201;
  readonly errores?: readonly CodigoError[];
};

export type Entrada<P, Q, B> = { readonly params: P; readonly query: Q; readonly cuerpo: B; readonly demo: DemoActual | null };

const DESCRIPCION_ERROR: Record<CodigoError, string> = {
  400: 'Datos inválidos',
  404: 'No existe',
  409: 'Una regla de negocio lo impide',
  429: 'Demasiadas peticiones',
  503: 'Servicio no disponible',
};

const CabeceraDemo = z.object({
  'x-demo-id': z.uuid().meta({ description: 'Identificador de la demo (POST /api/demos)' }),
});

const validar = <T>(esquema: z.ZodType<T> | undefined, valor: unknown, parte: string): Resultado<T> => {
  if (!esquema) return { ok: true, valor: undefined as T };
  const r = esquema.safeParse(valor);
  if (r.success) return { ok: true, valor: r.data };
  const detalle = r.error.issues.map((i) => `${[parte, ...i.path].join('.')}: ${i.message}`).join('; ');
  return { ok: false, error: { codigo: 'DATOS_INVALIDOS', regla: 'ENTRADA', mensaje: detalle, http: 400 } };
};

/**
 * Declara una ruta: la registra en OpenAPI, valida params, query y cuerpo con zod,
 * carga la demo si corresponde y traduce el Resultado del manejador a HTTP.
 */
export const definirRuta = <P, Q, B, R>(
  ctx: ContextoRutas,
  def: DefinicionRuta<P, Q, B, R>,
  manejador: (entrada: Entrada<P, Q, B>) => Promise<Resultado<R>>,
): void => {
  const estadoExito = def.estadoExito ?? 200;
  const respuestas: Record<string, { description: string; content: { 'application/json': { schema: z.ZodType } } }> = {
    [estadoExito]: { description: 'Éxito', content: { 'application/json': { schema: def.respuesta } } },
  };
  for (const codigo of new Set<CodigoError>([400, ...(def.errores ?? []), ...(def.conDemo ? [404 as const] : [])])) {
    respuestas[codigo] = { description: DESCRIPCION_ERROR[codigo], content: { 'application/json': { schema: ErrorApi } } };
  }
  ctx.registro.registerPath({
    method: def.metodo,
    path: def.ruta.replace(/:(\w+)/g, '{$1}'),
    summary: def.resumen,
    tags: [def.etiqueta],
    request: {
      ...(def.params ? { params: def.params as unknown as z.ZodObject } : {}),
      ...(def.query ? { query: def.query as unknown as z.ZodObject } : {}),
      ...(def.conDemo ? { headers: CabeceraDemo } : {}),
      ...(def.cuerpo ? { body: { content: { 'application/json': { schema: def.cuerpo } } } } : {}),
    },
    responses: respuestas,
  });

  const intermedios: RequestHandler[] = def.conDemo ? [ctx.cargarDemo] : [];
  ctx.router[def.metodo](def.ruta, ...intermedios, async (req, res) => {
    const params = validar(def.params, req.params, 'params');
    if (!params.ok) return responderError(res, params.error);
    const query = validar(def.query, req.query, 'query');
    if (!query.ok) return responderError(res, query.error);
    const cuerpo = validar(def.cuerpo, req.body ?? {}, 'cuerpo');
    if (!cuerpo.ok) return responderError(res, cuerpo.error);
    const demo = (res.locals.demo as DemoActual | undefined) ?? null;
    const r = await manejador({ params: params.valor, query: query.valor, cuerpo: cuerpo.valor, demo });
    if (!r.ok) return responderError(res, r.error);
    res.status(estadoExito).json(r.valor);
  });
};

const version = (): string =>
  (JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version;

export const crearRegistro = (): OpenAPIRegistry => new OpenAPIRegistry();

export const generarDocumento = (registro: OpenAPIRegistry) =>
  new OpenApiGeneratorV31(registro.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Cupos que no se pierden — API',
      version: version(),
      description:
        'API de la secretaria de admisión: agenda, cupos liberados, ofertas a la lista de espera, panel y recordatorios. ' +
        'Crea una demo con POST /api/demos y envía su id en la cabecera X-Demo-Id. Datos 100 % ficticios.',
    },
    servers: [{ url: '/' }],
  });
