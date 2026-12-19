import { afterAll, describe, expect, it } from 'vitest';
import { cargarSemilla } from '../src/db/semilla/cargar.js';
import { CARPETA_DATOS, poolAdminPrueba, poolPrueba } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
  await poolAdminPrueba().end();
});

const contar = async (tabla: string) =>
  Number((await poolPrueba().query<{ n: string }>(`select count(*) as n from ${tabla}`)).rows[0]!.n);

describe('semilla', () => {
  it('no se carga dos veces', async () => {
    expect(await cargarSemilla(poolAdminPrueba(), CARPETA_DATOS)).toBe('ya_existia');
  });

  it('carga los datos originales y los catálogos', async () => {
    expect(await contar('original_citas')).toBe(153);
    expect(await contar('original_lista_espera')).toBe(40);
    expect(await contar('historial_asistencia')).toBe(396);
    expect(await contar(`centros where id <> 'CEN-T'`)).toBe(2);
    expect(await contar(`especialidades where codigo <> 9999`)).toBe(6);
    expect(await contar(`secretarias where id like 'SEC-0%'`)).toBe(3);
  });

  it('guarda la hora de la agenda sin correrla', async () => {
    const r = await poolPrueba().query<{ inicio: string }>(`select inicio from original_citas where cita_id = 'CIT-0068'`);
    expect(r.rows[0]?.inicio).toBe('2026-12-17T10:00');
  });
});
