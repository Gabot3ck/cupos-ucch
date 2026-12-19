import type pg from 'pg';
import { leerDatos } from './leer.js';

/** Secretarias ficticias para elegir quién opera (no hay login real). */
export const SECRETARIAS = [
  { id: 'SEC-01', nombre: 'Ana Rojas' },
  { id: 'SEC-02', nombre: 'Carla Muñoz' },
  { id: 'SEC-03', nombre: 'Daniela Soto' },
] as const;

/** Inserta un arreglo de objetos con una sola sentencia, mapeando las columnas indicadas. */
const insertarLote = async (
  c: pg.PoolClient,
  tabla: string,
  columnas: readonly string[],
  filas: readonly Record<string, unknown>[],
): Promise<void> => {
  const lista = columnas.join(', ');
  await c.query(
    `insert into ${tabla} (${lista}) select ${lista} from json_populate_recordset(null::${tabla}, $1::json)`,
    [JSON.stringify(filas)],
  );
};

/**
 * Carga catálogos, datos originales e historial en una transacción.
 * Si ya hay especialidades del challenge, no hace nada.
 */
export const cargarSemilla = async (pool: pg.Pool, dir: string): Promise<'cargada' | 'ya_existia'> => {
  const d = await leerDatos(dir);
  const c = await pool.connect();
  try {
    await c.query('begin');
    const ya = await c.query('select 1 from original_citas limit 1');
    if (ya.rowCount) {
      await c.query('rollback');
      return 'ya_existia';
    }
    await insertarLote(c, 'especialidades', ['codigo', 'nombre_oficial', 'nombre_corto'],
      d.especialidades.map((e) => ({ codigo: e.codigo, nombre_oficial: e.nombreOficial, nombre_corto: e.nombreCorto })));
    await insertarLote(c, 'centros', ['id', 'nombre', 'codigo_deis', 'region_codigo', 'region_nombre', 'comuna_codigo', 'comuna_nombre'],
      d.centros.map((x) => ({
        id: x.id, nombre: x.nombre, codigo_deis: x.codigoDeis, region_codigo: x.regionCodigo,
        region_nombre: x.regionNombre, comuna_codigo: x.comunaCodigo, comuna_nombre: x.comunaNombre,
      })));
    await insertarLote(c, 'secretarias', ['id', 'nombre'], SECRETARIAS);
    await insertarLote(c, 'original_citas',
      ['cita_id', 'inicio', 'duracion_min', 'profesional_id', 'box', 'especialidad_codigo', 'tipo_consulta_codigo',
        'paciente_id', 'tipo_identificador', 'estado', 'centro_id'],
      d.citas.map((x) => ({
        cita_id: x.citaId, inicio: x.inicio, duracion_min: x.duracionMin, profesional_id: x.profesionalId, box: x.box,
        especialidad_codigo: x.especialidadCodigo, tipo_consulta_codigo: x.tipoConsultaCodigo, paciente_id: x.pacienteId,
        tipo_identificador: x.tipoIdentificador, estado: x.estado, centro_id: x.centroId,
      })));
    await insertarLote(c, 'original_lista_espera',
      ['paciente_id', 'tipo_identificador', 'especialidad_codigo', 'prioridad', 'fecha_ingreso', 'centro_id'],
      d.listaEspera.map((x) => ({
        paciente_id: x.pacienteId, tipo_identificador: x.tipoIdentificador, especialidad_codigo: x.especialidadCodigo,
        prioridad: x.prioridad, fecha_ingreso: x.fechaIngreso, centro_id: x.centroId,
      })));
    await insertarLote(c, 'historial_asistencia', ['paciente_id', 'fecha', 'estado_final'],
      d.historial.map((x) => ({ paciente_id: x.pacienteId, fecha: x.fecha, estado_final: x.estadoFinal })));
    await c.query('commit');
    return 'cargada';
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
};
