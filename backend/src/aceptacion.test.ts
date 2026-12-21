// Criterios de aceptación del enunciado sobre el dominio. Lo esperado se lee de
// ejemplos_aceptacion.json. CA2 necesita la base y se prueba en integración.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import type { EstadoCita, Prioridad } from '@cupos/compartido';
import { leerDatos, type DatosOriginales } from './db/semilla/leer.js';
import { aMinutos, desdeMinutos } from './dominio/tiempo.js';
import { validarCambio } from './modulos/citas/dominio/estados.js';
import { liberaCupo } from './modulos/citas/dominio/liberacion.js';
import { evaluarRiesgo } from './modulos/citas/dominio/riesgo.js';
import { calcularCandidatos } from './modulos/cupos/dominio/candidatos.js';

const DATOS = fileURLToPath(new URL('../../datos', import.meta.url));

type Ejemplos = {
  fecha_referencia: string;
  CA1: {
    cupo: { centro_id: string; inicio: string };
    lista_espera: { paciente_id: string; prioridad: Prioridad; fecha_ingreso: string }[];
    esperado_orden: string[];
  };
  CA3: { cita_inicio: string; cancelada_en: string; esperado_cupo_liberado: boolean };
  CA4: { estado_actual: EstadoCita; intento: EstadoCita; esperado: string };
  CA5: { paciente_id: string; fecha_referencia: string; esperado_riesgo_inasistencia: boolean; inasistencias_en_historial: string[] };
  ejemplos_adicionales_con_los_archivos: {
    cupo_cardiologia: { cita_id: string; esperado_primero: string; esperado_segundo: string };
    cupo_dermatologia: { cita_id: string; esperado_primero: string };
  };
};
const ejemplos = JSON.parse(readFileSync(`${DATOS}/ejemplos_aceptacion.json`, 'utf8')) as Ejemplos;
const hora = (texto: string) => texto.replace(' ', 'T');
const AHORA = `${ejemplos.fecha_referencia}T12:00`;

let datos: DatosOriginales;
beforeAll(async () => {
  datos = await leerDatos(DATOS);
});

/** Candidatos si se cancela una cita de la agenda, con los archivos completos. */
const candidatosAlCancelar = (citaId: string) => {
  const citas = datos.citas.map((c) => ({ ...c, fin: desdeMinutos(aMinutos(c.inicio) + c.duracionMin) }));
  const cupo = citas.find((c) => c.citaId === citaId);
  if (cupo === undefined) throw new Error(`No existe ${citaId} en agenda.csv`);
  return calcularCandidatos({
    cupo,
    lista: datos.listaEspera,
    citasActivas: citas.filter((c) => c.estado !== 'cancelada' && c.citaId !== citaId),
    yaOfrecidos: [],
    ofrecidosEsaHora: [],
    respuestasEseDia: [],
    conOfertaAbierta: [],
    ahora: AHORA,
  });
};

describe('criterios de aceptación', () => {
  it('CA1: ofrece por prioridad y luego por antigüedad', () => {
    const { cupo, lista_espera, esperado_orden } = ejemplos.CA1;
    const inicio = hora(cupo.inicio);
    const r = calcularCandidatos({
      cupo: { citaId: 'CIT-0068', inicio, fin: desdeMinutos(aMinutos(inicio) + 30), especialidadCodigo: 3, centroId: cupo.centro_id },
      lista: lista_espera.map((e) => ({
        pacienteId: e.paciente_id,
        prioridad: e.prioridad,
        fechaIngreso: e.fecha_ingreso,
        especialidadCodigo: 3,
        centroId: cupo.centro_id,
      })),
      citasActivas: [],
      yaOfrecidos: [],
      ofrecidosEsaHora: [],
      respuestasEseDia: [],
      conOfertaAbierta: [],
      ahora: AHORA,
    });
    expect(r.elegibles.map((e) => e.pacienteId)).toEqual(esperado_orden);
  });

  it('CA3: cancelar con 30 minutos no libera el cupo', () => {
    const { cita_inicio, cancelada_en, esperado_cupo_liberado } = ejemplos.CA3;
    expect(liberaCupo(hora(cita_inicio), hora(cancelada_en))).toBe(esperado_cupo_liberado);
  });

  it('CA4: una cita atendida no puede pasar a no asistió', () => {
    const { estado_actual, intento, esperado } = ejemplos.CA4;
    const r = validarCambio({ estado: estado_actual, inicio: '2026-12-16T09:00' }, intento, AHORA);
    expect(r.ok ? 'aceptado' : 'rechazado').toBe(esperado);
    expect(r).toMatchObject({ error: { codigo: 'TRANSICION_INVALIDA' } });
  });

  it('CA5: PAC-052 queda en riesgo con su historial', () => {
    const { paciente_id, fecha_referencia, esperado_riesgo_inasistencia, inasistencias_en_historial } = ejemplos.CA5;
    const fechas = datos.historial.filter((h) => h.pacienteId === paciente_id && h.estadoFinal === 'no_asistio').map((h) => h.fecha);
    expect(fechas).toEqual(inasistencias_en_historial);
    expect(evaluarRiesgo(fechas, `${fecha_referencia}T12:00`).enRiesgo).toBe(esperado_riesgo_inasistencia);
  });

  it('CIT-0068 con los archivos: PAC-022, luego PAC-014, y PAC-070 no corresponde por centro', () => {
    const caso = ejemplos.ejemplos_adicionales_con_los_archivos.cupo_cardiologia;
    const r = candidatosAlCancelar(caso.cita_id);
    expect(r.elegibles.slice(0, 2).map((e) => e.pacienteId)).toEqual([caso.esperado_primero, caso.esperado_segundo]);
    expect(r.saltados).toContainEqual(expect.objectContaining({ pacienteId: 'PAC-070', motivo: 'otro_centro' }));
  });

  it('CIT-0088 con los archivos: PAC-061, porque PAC-060 ya tiene CIT-0086 a esa hora', () => {
    const caso = ejemplos.ejemplos_adicionales_con_los_archivos.cupo_dermatologia;
    const r = candidatosAlCancelar(caso.cita_id);
    expect(r.elegibles[0]?.pacienteId).toBe(caso.esperado_primero);
    expect(r.saltados).toContainEqual(
      expect.objectContaining({ pacienteId: 'PAC-060', motivo: 'cita_a_esa_hora', citaConflicto: 'CIT-0086' }),
    );
  });
});
