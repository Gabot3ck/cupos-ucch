import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { existeSecretaria } from '../src/modulos/catalogos/datos.js';
import { appPrueba, poolPrueba } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
});

describe('GET /api/catalogos', () => {
  it('no necesita demo y entrega los catálogos del challenge', async () => {
    const crudo = (await request(appPrueba()).get('/api/catalogos').expect(200)).body;
    // Otras pruebas agregan catálogos de prueba (SEC-T, CEN-T, 9999) a la misma base
    const c = {
      ...crudo,
      centros: crudo.centros.filter((x: { id: string }) => x.id !== 'CEN-T'),
      secretarias: crudo.secretarias.filter((x: { id: string }) => x.id !== 'SEC-T'),
      especialidades: crudo.especialidades.filter((x: { codigo: number }) => x.codigo !== 9999),
    };
    expect(c.centros).toHaveLength(2);
    expect(c.centros[0]).toEqual({
      id: 'CEN-01',
      nombre: 'Centro Médico Aurora Providencia (ficticio)',
      codigoDeis: '999001',
      region: expect.any(String),
      comuna: 'Providencia',
    });
    expect(c.secretarias).toEqual([
      { id: 'SEC-01', nombre: 'Ana Rojas' },
      { id: 'SEC-02', nombre: 'Carla Muñoz' },
      { id: 'SEC-03', nombre: 'Daniela Soto' },
    ]);
    expect(c.especialidades).toHaveLength(6);
    expect(c.especialidades.find((e: { codigo: number }) => e.codigo === 53)).toEqual({
      codigo: 53,
      nombreOficial: 'Traumatología y Ortopedia',
      nombreCorto: 'Traumatología',
    });
    expect(c.profesionales).toHaveLength(8);
    expect(c.profesionales[0]).toEqual({ id: 'PROF-01', especialidadCodigo: 3, box: 'B1' });
    expect(c.boxes).toEqual(['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8']);
  });
});

describe('existeSecretaria', () => {
  it('reconoce las secretarias de la lista', async () => {
    expect(await existeSecretaria(poolPrueba(), 'SEC-01')).toBe(true);
    expect(await existeSecretaria(poolPrueba(), 'SEC-99')).toBe(false);
  });
});
