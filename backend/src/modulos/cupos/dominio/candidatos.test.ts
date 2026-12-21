import { describe, expect, it } from 'vitest';
import { calcularCandidatos, ordenarLista, type CitaActiva, type CupoBase, type EntradaLista } from './candidatos.js';

const CARDIOLOGIA = 3;
const cupo: CupoBase = {
  citaId: 'CIT-0068',
  inicio: '2026-12-17T10:00',
  fin: '2026-12-17T10:30',
  especialidadCodigo: CARDIOLOGIA,
  centroId: 'CEN-01',
};
const persona = (pacienteId: string, cambios: Partial<EntradaLista> = {}): EntradaLista => ({
  pacienteId,
  especialidadCodigo: CARDIOLOGIA,
  prioridad: 'Alta',
  fechaIngreso: '2026-12-01',
  centroId: 'CEN-01',
  ...cambios,
});
const citaDe = (pacienteId: string, inicio: string, fin: string): CitaActiva => ({ pacienteId, citaId: 'CIT-0500', inicio, fin });
const calcular = (cambios: Partial<Parameters<typeof calcularCandidatos>[0]>) =>
  calcularCandidatos({
    cupo,
    lista: [persona('PAC-001')],
    citasActivas: [],
    yaOfrecidos: [],
    ofrecidosEsaHora: [],
    respuestasEseDia: [],
    conOfertaAbierta: [],
    ahora: '2026-12-16T12:00',
    ...cambios,
  });
const ids = (l: readonly { pacienteId: string }[]) => l.map((e) => e.pacienteId);

describe('R3: ordenarLista', () => {
  it('ordena por prioridad antes que por antigüedad', () => {
    const lista = [
      persona('PAC-001', { prioridad: 'Baja', fechaIngreso: '2026-01-01' }),
      persona('PAC-002', { prioridad: 'Media', fechaIngreso: '2026-06-01' }),
      persona('PAC-003', { prioridad: 'Alta', fechaIngreso: '2026-12-01' }),
    ];
    expect(ids(ordenarLista(lista))).toEqual(['PAC-003', 'PAC-002', 'PAC-001']);
  });
  it('con la misma prioridad, primero quien espera hace más tiempo', () => {
    const lista = [persona('PAC-001', { fechaIngreso: '2026-12-01' }), persona('PAC-002', { fechaIngreso: '2026-11-28' })];
    expect(ids(ordenarLista(lista))).toEqual(['PAC-002', 'PAC-001']);
  });
  it('en empate total ordena por número de paciente', () => {
    expect(ids(ordenarLista([persona('PAC-030'), persona('PAC-004'), persona('PAC-012')]))).toEqual(['PAC-004', 'PAC-012', 'PAC-030']);
  });
  it('no modifica la lista recibida', () => {
    const lista = [persona('PAC-002'), persona('PAC-001')];
    ordenarLista(lista);
    expect(ids(lista)).toEqual(['PAC-002', 'PAC-001']);
  });
});

describe('R4: calcularCandidatos', () => {
  it('numera a los elegibles en orden y cuenta sus días de espera', () => {
    const r = calcular({ lista: [persona('PAC-014'), persona('PAC-022', { fechaIngreso: '2026-11-28' })] });
    expect(r.elegibles).toMatchObject([
      { pacienteId: 'PAC-022', posicion: 1, diasEsperando: 18, otraOfertaAbierta: false, respondioEseDia: null },
      { pacienteId: 'PAC-014', posicion: 2, diasEsperando: 15, otraOfertaAbierta: false },
    ]);
    expect(r.saltados).toEqual([]);
  });
  it('ignora otras especialidades, también como saltadas', () => {
    expect(calcular({ lista: [persona('PAC-001', { especialidadCodigo: 12 })] })).toEqual({ elegibles: [], saltados: [] });
  });
  it('salta a quien espera en otro centro', () => {
    const r = calcular({ lista: [persona('PAC-070', { centroId: 'CEN-02' })] });
    expect(r.elegibles).toEqual([]);
    expect(r.saltados).toMatchObject([{ pacienteId: 'PAC-070', motivo: 'otro_centro', citaConflicto: null }]);
  });
  it('salta a quien tiene una cita que se solapa en parte', () => {
    const r = calcular({ citasActivas: [citaDe('PAC-001', '2026-12-17T10:15', '2026-12-17T10:45')] });
    expect(r.elegibles).toEqual([]);
    expect(r.saltados).toMatchObject([{ pacienteId: 'PAC-001', motivo: 'cita_a_esa_hora', citaConflicto: 'CIT-0500' }]);
  });
  it('una cita que termina justo al inicio del cupo no impide ofrecer', () => {
    const r = calcular({ citasActivas: [citaDe('PAC-001', '2026-12-17T09:30', '2026-12-17T10:00')] });
    expect(ids(r.elegibles)).toEqual(['PAC-001']);
  });
  it('la cita de otra persona a esa hora no impide ofrecer', () => {
    const r = calcular({ citasActivas: [citaDe('PAC-999', '2026-12-17T10:00', '2026-12-17T10:30')] });
    expect(ids(r.elegibles)).toEqual(['PAC-001']);
  });
  it('salta a quien ya recibió una oferta de este cupo', () => {
    const r = calcular({ yaOfrecidos: ['PAC-001'] });
    expect(r.elegibles).toEqual([]);
    expect(r.saltados).toMatchObject([{ pacienteId: 'PAC-001', motivo: 'ya_ofrecido', citaConflicto: null }]);
  });
  it('salta a quien rechazó o no contestó esta misma hora en un cupo anterior', () => {
    const r = calcular({ lista: [persona('PAC-001'), persona('PAC-002')], ofrecidosEsaHora: ['PAC-001'] });
    expect(ids(r.elegibles)).toEqual(['PAC-002']);
    expect(r.saltados).toMatchObject([{ pacienteId: 'PAC-001', motivo: 'ofrecido_esa_hora', citaConflicto: null }]);
  });
  it('avisa la última vez que la persona rechazó o no contestó otro cupo de ese día, sin excluirla', () => {
    const r = calcular({
      respuestasEseDia: [
        { pacienteId: 'PAC-001', respuesta: 'no_contesta', inicio: '2026-12-17T09:00' },
        { pacienteId: 'PAC-001', respuesta: 'rechaza', inicio: '2026-12-17T09:30' },
      ],
    });
    expect(r.elegibles).toMatchObject([{ pacienteId: 'PAC-001', respondioEseDia: { respuesta: 'rechaza', inicio: '2026-12-17T09:30' } }]);
  });
  it('tener otra oferta abierta avisa, pero no excluye', () => {
    expect(calcular({ conOfertaAbierta: ['PAC-001'] }).elegibles).toMatchObject([{ pacienteId: 'PAC-001', otraOfertaAbierta: true }]);
  });
  it('con varios motivos informa uno: ya ofrecido, otro centro y cita a esa hora, en ese orden', () => {
    const lista = [persona('PAC-001', { centroId: 'CEN-02' })];
    const citasActivas = [citaDe('PAC-001', '2026-12-17T10:00', '2026-12-17T10:30')];
    expect(calcular({ lista, citasActivas, yaOfrecidos: ['PAC-001'] }).saltados).toMatchObject([{ motivo: 'ya_ofrecido', citaConflicto: null }]);
    expect(calcular({ lista, citasActivas }).saltados).toMatchObject([{ motivo: 'otro_centro', citaConflicto: null }]);
  });
  it('los saltados no ocupan posición y siguen el orden de R3', () => {
    const lista = [
      persona('PAC-003', { prioridad: 'Baja' }),
      persona('PAC-002', { prioridad: 'Media', centroId: 'CEN-02' }),
      persona('PAC-001', { centroId: 'CEN-02' }),
    ];
    const r = calcular({ lista });
    expect(r.elegibles).toMatchObject([{ pacienteId: 'PAC-003', posicion: 1 }]);
    expect(ids(r.saltados)).toEqual(['PAC-001', 'PAC-002']);
  });
});
