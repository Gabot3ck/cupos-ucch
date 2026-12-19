import { describe, expect, it } from 'vitest';
import { motivoRecordatorio, ordenarRecordatorios, type ItemRecordatorio } from './orden.js';

const item = (citaId: string, cambios: Partial<ItemRecordatorio> = {}): ItemRecordatorio => ({
  citaId,
  inicio: '2026-12-17T10:00',
  estado: 'confirmada',
  inasistencias90: 0,
  enRiesgo: false,
  ...cambios,
});

describe('ordenarRecordatorios', () => {
  it.each<[string, ItemRecordatorio, ItemRecordatorio]>([
    [
      'en riesgo antes que sin confirmar',
      item('CIT-0002', { enRiesgo: true, inasistencias90: 2 }),
      item('CIT-0001', { estado: 'agendada', inasistencias90: 1 }),
    ],
    [
      'más inasistencias primero',
      item('CIT-0002', { enRiesgo: true, inasistencias90: 3 }),
      item('CIT-0001', { enRiesgo: true, inasistencias90: 2, estado: 'agendada' }),
    ],
    ['agendada antes que confirmada', item('CIT-0002', { estado: 'agendada', inicio: '2026-12-17T16:00' }), item('CIT-0001')],
    ['la hora más próxima primero', item('CIT-0002', { inicio: '2026-12-17T09:00' }), item('CIT-0001')],
    ['en empate total, por número de cita', item('CIT-0001'), item('CIT-0002')],
  ])('%s', (_nombre, primero, segundo) => {
    expect(ordenarRecordatorios([segundo, primero])).toEqual([primero, segundo]);
    expect(ordenarRecordatorios([primero, segundo])).toEqual([primero, segundo]);
  });
});

describe('motivoRecordatorio', () => {
  it.each<[Partial<ItemRecordatorio>, string]>([
    [{ enRiesgo: true, inasistencias90: 2, estado: 'agendada' }, 'Riesgo de inasistencia: 2 en 90 días · Aún no confirma'],
    [{ enRiesgo: true, inasistencias90: 3 }, 'Riesgo de inasistencia: 3 en 90 días'],
    [{ inasistencias90: 1 }, '1 inasistencia en 90 días'],
    [{ inasistencias90: 1, estado: 'agendada' }, '1 inasistencia en 90 días · Aún no confirma'],
    [{ estado: 'agendada' }, 'Aún no confirma'],
    [{}, 'Confirmada, sin inasistencias recientes'],
  ])('%j → %s', (cambios, texto) => {
    expect(motivoRecordatorio(item('CIT-0001', cambios))).toBe(texto);
  });
});
