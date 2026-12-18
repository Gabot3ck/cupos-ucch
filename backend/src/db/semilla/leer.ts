import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { EstadoCita, Fecha, Prioridad, type HoraLocal } from '@cupos/compartido';

/** Lee un CSV simple (sin comillas): quita el BOM, acepta CRLF y omite líneas vacías. */
export const parsearCsv = (texto: string, separador: ',' | ';'): Record<string, string>[] => {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const [encabezado, ...filas] = lineas;
  if (encabezado === undefined) return [];
  const columnas = encabezado.split(separador).map((c) => c.trim());
  return filas.map((linea) => {
    const valores = linea.split(separador);
    return Object.fromEntries(columnas.map((c, i) => [c, (valores[i] ?? '').trim()]));
  });
};

/** Valida cada fila con zod. El error nombra archivo, fila (contando el encabezado como fila 1) y campo. */
export const validarCsv = <T>(archivo: string, texto: string, separador: ',' | ';', esquema: z.ZodType<T>): T[] =>
  parsearCsv(texto, separador).map((fila, i) => {
    const r = esquema.safeParse(fila);
    if (!r.success) {
      const detalle = r.error.issues.map((p) => `${p.path.join('.')}: ${p.message}`).join('; ');
      throw new Error(`${archivo}, fila ${i + 2}: ${detalle}`);
    }
    return r.data;
  });

const entero = z.coerce.number().int();
const texto = z.string().min(1);

const FilaAgenda = z.object({
  cita_id: z.string().regex(/^CIT-\d{4}$/),
  fecha_hora: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
  duracion_min: entero.positive(),
  profesional_id: texto,
  box: texto,
  especialidad: texto,
  especialidad_codigo: entero,
  tipo_consulta_codigo: entero,
  paciente_id: z.string().regex(/^PAC-\d{3}$/),
  tipo_identificador: entero,
  estado: EstadoCita,
});

export const FilaListaEspera = z.object({
  paciente_id: z.string().regex(/^PAC-\d{3}$/),
  tipo_identificador: entero,
  especialidad: texto,
  especialidad_codigo: entero,
  prioridad: Prioridad,
  fecha_ingreso: Fecha,
  centro_id: texto,
});

const FilaCentro = z.object({
  centro_id: texto,
  nombre: texto,
  codigo_deis: texto,
  region_codigo: entero,
  comuna_codigo: entero,
});

const FilaHistorial = z.object({
  paciente_id: z.string().regex(/^PAC-\d{3}$/),
  fecha: Fecha,
  estado_final: z.enum(['asistio', 'no_asistio', 'cancelada']),
});

const FilaN231 = z.object({ Código: entero, Valor: texto });

export type CentroOriginal = {
  readonly id: string; readonly nombre: string; readonly codigoDeis: string;
  readonly regionCodigo: number; readonly regionNombre: string;
  readonly comunaCodigo: number; readonly comunaNombre: string;
};
export type EspecialidadOriginal = { readonly codigo: number; readonly nombreOficial: string; readonly nombreCorto: string };
export type CitaOriginal = {
  readonly citaId: string; readonly inicio: HoraLocal; readonly duracionMin: number;
  readonly profesionalId: string; readonly box: string; readonly especialidadCodigo: number;
  readonly tipoConsultaCodigo: number; readonly pacienteId: string; readonly tipoIdentificador: number;
  readonly estado: EstadoCita; readonly centroId: string;
};
export type EntradaListaOriginal = {
  readonly pacienteId: string; readonly tipoIdentificador: number; readonly especialidadCodigo: number;
  readonly prioridad: Prioridad; readonly fechaIngreso: Fecha; readonly centroId: string;
};
export type HistorialOriginal = { readonly pacienteId: string; readonly fecha: Fecha; readonly estadoFinal: 'asistio' | 'no_asistio' | 'cancelada' };

export type DatosOriginales = {
  readonly centros: readonly CentroOriginal[];
  readonly especialidades: readonly EspecialidadOriginal[];
  readonly citas: readonly CitaOriginal[];
  readonly listaEspera: readonly EntradaListaOriginal[];
  readonly historial: readonly HistorialOriginal[];
};

/** Según LEEME.txt, toda la agenda es del centro CEN-01. */
export const CENTRO_DE_LA_AGENDA = 'CEN-01';

const N231 = {
  especialidades: 'codigos_n231/especialidad-subespecialidad_medica_v1.0.0.csv',
  regiones: 'codigos_n231/region_v1.0.0.csv',
  comunas: 'codigos_n231/comuna_v1.0.0.csv',
} as const;

const buscarN231 = (lista: Map<number, string>, archivo: string, codigo: number, origen: string): string => {
  const valor = lista.get(codigo);
  if (valor === undefined) throw new Error(`${origen}: el código ${codigo} no existe en ${archivo} (Norma Técnica N°231)`);
  return valor;
};

/** Lee y valida los archivos del challenge. Falla con un mensaje claro si algo no cuadra. */
export const leerDatos = async (dir: string): Promise<DatosOriginales> => {
  const leer = (archivo: string) => readFile(join(dir, archivo), 'utf8');
  const n231 = async (archivo: string) =>
    new Map(validarCsv(archivo, await leer(archivo), ';', FilaN231).map((f) => [f.Código, f.Valor]));

  const [agenda, lista, centros, historial, espN231, regiones, comunas] = await Promise.all([
    leer('agenda.csv').then((t) => validarCsv('agenda.csv', t, ',', FilaAgenda)),
    leer('lista_espera.csv').then((t) => validarCsv('lista_espera.csv', t, ',', FilaListaEspera)),
    leer('centros.csv').then((t) => validarCsv('centros.csv', t, ',', FilaCentro)),
    leer('historial_asistencia.csv').then((t) => validarCsv('historial_asistencia.csv', t, ',', FilaHistorial)),
    n231(N231.especialidades),
    n231(N231.regiones),
    n231(N231.comunas),
  ]);

  // Especialidades: un nombre corto por código en agenda y lista, y nombre oficial desde N°231.
  const cortos = new Map<number, string>();
  for (const f of [...agenda, ...lista]) {
    const previo = cortos.get(f.especialidad_codigo);
    if (previo !== undefined && previo !== f.especialidad) {
      throw new Error(`La especialidad ${f.especialidad_codigo} aparece como "${previo}" y como "${f.especialidad}"`);
    }
    cortos.set(f.especialidad_codigo, f.especialidad);
  }
  const especialidades = [...cortos.entries()]
    .sort(([a], [b]) => a - b)
    .map(([codigo, nombreCorto]) => ({
      codigo,
      nombreCorto,
      nombreOficial: buscarN231(espN231, N231.especialidades, codigo, 'especialidad'),
    }));

  const idsCentros = new Set(centros.map((c) => c.centro_id));
  for (const [i, f] of lista.entries()) {
    if (!idsCentros.has(f.centro_id)) throw new Error(`lista_espera.csv, fila ${i + 2}: centro_id ${f.centro_id} no existe en centros.csv`);
  }

  return {
    centros: centros.map((c) => ({
      id: c.centro_id,
      nombre: c.nombre,
      codigoDeis: c.codigo_deis,
      regionCodigo: c.region_codigo,
      regionNombre: buscarN231(regiones, N231.regiones, c.region_codigo, `centro ${c.centro_id}`),
      comunaCodigo: c.comuna_codigo,
      comunaNombre: buscarN231(comunas, N231.comunas, c.comuna_codigo, `centro ${c.centro_id}`),
    })),
    especialidades,
    citas: agenda.map((f) => ({
      citaId: f.cita_id,
      inicio: f.fecha_hora.replace(' ', 'T'),
      duracionMin: f.duracion_min,
      profesionalId: f.profesional_id,
      box: f.box,
      especialidadCodigo: f.especialidad_codigo,
      tipoConsultaCodigo: f.tipo_consulta_codigo,
      pacienteId: f.paciente_id,
      tipoIdentificador: f.tipo_identificador,
      estado: f.estado,
      centroId: CENTRO_DE_LA_AGENDA,
    })),
    listaEspera: lista.map((f) => ({
      pacienteId: f.paciente_id,
      tipoIdentificador: f.tipo_identificador,
      especialidadCodigo: f.especialidad_codigo,
      prioridad: f.prioridad,
      fechaIngreso: f.fecha_ingreso,
      centroId: f.centro_id,
    })),
    historial: historial.map((f) => ({ pacienteId: f.paciente_id, fecha: f.fecha, estadoFinal: f.estado_final })),
  };
};
