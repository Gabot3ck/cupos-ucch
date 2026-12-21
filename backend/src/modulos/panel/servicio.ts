import type pg from 'pg';
import type { ConsultaPanel, MotivoRegistrado, Panel } from '@cupos/compartido';
import { exito, fallo, type Resultado } from '../../dominio/resultado.js';
import type { DemoActual } from '../../http/openapi.js';
import { cancelacionesPorMotivo, citasNuevasActivas, contarInasistencias, horasCanceladasTarde, horasLiberadas } from './datos.js';
import { calcularIndicadores } from './dominio/indicadores.js';

/** Días que cubre la agenda del challenge. */
const PRIMER_DIA = '2026-12-16';
const ULTIMO_DIA = '2026-12-18';

/** Indicadores de la jefa: cuántos cupos se liberan, cuántos se recuperan y por qué se pierden. */
export const verPanel = async (pool: pg.Pool, demo: DemoActual, consulta: ConsultaPanel): Promise<Resultado<Panel>> => {
  const { desde = PRIMER_DIA, hasta = ULTIMO_DIA } = consulta;
  if (desde > hasta) {
    return fallo({
      codigo: 'RANGO_INVALIDO',
      regla: 'ENTRADA',
      mensaje: `La fecha inicial (${desde}) es posterior a la final (${hasta}). Corrige el rango.`,
      http: 400,
    });
  }
  const rango = { desde, hasta };
  const [liberadas, nuevas, canceladasTarde, inasistencias, cancelaciones] = await Promise.all([
    horasLiberadas(pool, demo.id, rango),
    citasNuevasActivas(pool, demo.id, rango),
    horasCanceladasTarde(pool, demo.id, rango),
    contarInasistencias(pool, demo.id, rango),
    cancelacionesPorMotivo(pool, demo.id, rango),
  ]);
  const { vencidosSinRecuperar, ...indicadores } = calcularIndicadores({
    horasLiberadas: liberadas,
    citasNuevasActivas: nuevas,
    canceladasTarde,
    ahora: demo.ahora,
  });
  const totalDe = (motivo: MotivoRegistrado) => cancelaciones.find((x) => x.motivo === motivo)?.total ?? 0;
  return exito({
    ...rango,
    ...indicadores,
    motivosPerdida: {
      inasistencias,
      cancelacionesTardias: canceladasTarde.length,
      vencidosSinRecuperar,
    },
    motivosCancelacion: {
      otra_hora: totalDe('otra_hora'),
      no_puede_asistir: totalDe('no_puede_asistir'),
      ya_no_necesita: totalDe('ya_no_necesita'),
      error_agendamiento: totalDe('error_agendamiento'),
      otro: totalDe('otro'),
      sin_informacion: totalDe('sin_informacion'),
    },
  });
};
