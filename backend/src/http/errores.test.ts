import { describe, expect, it } from 'vitest';
import { traducirErrorPg } from './errores.js';

const pgError = (code: string, constraint?: string) => Object.assign(new Error('pg'), { code, constraint });

describe('traducirErrorPg', () => {
  it.each([
    ['23P01', 'citas_box_sin_solape', 'BOX_OCUPADO', 'R6'],
    ['23P01', 'citas_paciente_sin_solape', 'PACIENTE_CON_CITA', 'R4'],
    ['23505', 'ofertas_un_paciente_por_cupo', 'OFERTA_DUPLICADA', 'R5'],
    ['23505', 'respuestas_oferta_pkey', 'OFERTA_YA_RESPONDIDA', 'R5'],
  ])('%s en %s → %s (%s)', (code, constraint, codigo, regla) => {
    expect(traducirErrorPg(pgError(code, constraint))).toMatchObject({ codigo, regla, http: 409 });
  });

  it('devuelve null para otros errores', () => {
    expect(traducirErrorPg(pgError('23505', 'otra_restriccion'))).toBeNull();
    expect(traducirErrorPg(new Error('cualquiera'))).toBeNull();
    expect(traducirErrorPg('texto')).toBeNull();
  });
});
