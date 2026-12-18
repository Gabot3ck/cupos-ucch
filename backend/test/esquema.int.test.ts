import { afterAll, describe, expect, it } from 'vitest';
import { migrar } from '../src/db/migrar.js';
import { CARPETA_MIGRACIONES, poolAdminPrueba, poolPrueba } from './ayudantes.js';

afterAll(async () => {
  await poolPrueba().end();
  await poolAdminPrueba().end();
});

describe('esquema', () => {
  it('crea todas las tablas y la app las ve', async () => {
    const r = await poolPrueba().query<{ table_name: string }>(
      `select table_name from information_schema.tables where table_schema = 'public' order by 1`,
    );
    expect(r.rows.map((f) => f.table_name)).toEqual(
      expect.arrayContaining([
        'citas', 'cupos', 'cambios_estado', 'lista_espera', 'ofertas', 'respuestas_oferta', 'demos',
        'especialidades', 'centros', 'secretarias', 'historial_asistencia', 'original_citas',
        'original_lista_espera', 'migraciones',
      ]),
    );
  });

  it('no reaplica migraciones ya aplicadas', async () => {
    expect(await migrar(poolAdminPrueba(), CARPETA_MIGRACIONES)).toEqual([]);
  });

  it('devuelve los timestamp como HoraLocal aunque el proceso tenga otra zona', async () => {
    const zona = process.env.TZ;
    process.env.TZ = 'America/Santiago';
    try {
      const r = await poolPrueba().query<{ h: string; f: string }>(
        `select timestamp '2026-12-17 10:00' as h, date '2026-12-16' as f`,
      );
      expect(r.rows[0]).toEqual({ h: '2026-12-17T10:00', f: '2026-12-16' });
    } finally {
      process.env.TZ = zona;
    }
  });

  it('calcula fin como inicio más la duración', async () => {
    const r = await poolPrueba().query<{ fin: string }>(
      `select (timestamp '2026-12-17 10:00' + 30 * interval '1 minute') as fin`,
    );
    expect(r.rows[0]?.fin).toBe('2026-12-17T10:30');
  });
});
