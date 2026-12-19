import { describe, expect, it } from 'vitest';
import type { CitaAgenda } from '@cupos/compartido';
import { filtrarCitas } from './filtros';

const cita = (citaId: string, profesionalId: string, box: string, estado: CitaAgenda['estado']) => ({ citaId, profesionalId, box, estado }) as CitaAgenda;
const CITAS = [cita('1', 'PROF-01', 'B1', 'agendada'), cita('2', 'PROF-01', 'B2', 'confirmada'), cita('3', 'PROF-02', 'B2', 'agendada')];
const ids = (f: Parameters<typeof filtrarCitas>[1]) => filtrarCitas(CITAS, f).map((c) => c.citaId);

describe('filtrarCitas', () => {
  it('sin filtros devuelve todas, y los filtros se combinan', () => {
    expect(ids({})).toEqual(['1', '2', '3']);
    expect(ids({ profesionalId: 'PROF-01' })).toEqual(['1', '2']);
    expect(ids({ box: 'B2', estado: 'agendada' })).toEqual(['3']);
    expect(ids({ profesionalId: 'PROF-02', box: 'B1' })).toEqual([]);
  });
});
