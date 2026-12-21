import { describe, expect, it } from 'vitest';
import type { Elegible } from './candidatos.js';
import { explicarPrimero } from './explicacion.js';

const elegible = (pacienteId: string, cambios: Partial<Elegible> = {}): Elegible => ({
  pacienteId,
  especialidadCodigo: 3,
  prioridad: 'Alta',
  fechaIngreso: '2026-11-28',
  centroId: 'CEN-01',
  posicion: 1,
  diasEsperando: 18,
  otraOfertaAbierta: false,
  respondioEseDia: null,
  ...cambios,
});
const explicar = (...elegibles: Elegible[]) => explicarPrimero({ elegibles, saltados: [] });

describe('explicarPrimero', () => {
  it('sin elegibles no hay nada que explicar', () => {
    expect(explicar()).toBeNull();
  });
  it('una sola persona', () => {
    expect(explicar(elegible('PAC-022'))).toBe('Es la única persona que cumple las condiciones para este cupo.');
  });
  it('gana por prioridad', () => {
    expect(explicar(elegible('PAC-022'), elegible('PAC-031', { prioridad: 'Media', fechaIngreso: '2026-11-20' }))).toBe(
      'Tiene prioridad Alta; la siguiente tiene prioridad Media.',
    );
  });
  it('gana por tiempo de espera', () => {
    expect(explicar(elegible('PAC-022'), elegible('PAC-014', { fechaIngreso: '2026-12-01' }))).toBe(
      'Con la misma prioridad, es quien espera hace más tiempo (18 días).',
    );
  });
  it('dice "1 día" en singular', () => {
    expect(
      explicar(elegible('PAC-022', { fechaIngreso: '2026-12-15', diasEsperando: 1 }), elegible('PAC-014', { fechaIngreso: '2026-12-16' })),
    ).toBe('Con la misma prioridad, es quien espera hace más tiempo (1 día).');
  });
  it('empata en todo', () => {
    expect(explicar(elegible('PAC-014'), elegible('PAC-022'))).toBe(
      'Empata en prioridad y fecha de ingreso; se ordena por número de paciente.',
    );
  });
});
