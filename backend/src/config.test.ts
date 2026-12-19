import { describe, expect, it } from 'vitest';
import { leerConfig } from './config.js';

const base = { DATABASE_URL: 'postgres://a', DATABASE_URL_ADMIN: 'postgres://b' };

describe('leerConfig', () => {
  it('aplica los valores por defecto', () => {
    expect(leerConfig(base)).toEqual({
      puerto: 3000,
      databaseUrl: 'postgres://a',
      databaseUrlAdmin: 'postgres://b',
      datosDir: '../datos',
      limiteDemosPorHora: 30,
      confiarEnProxy: false,
    });
  });
  it('lee puerto y proxy desde el entorno', () => {
    expect(leerConfig({ ...base, CONFIAR_EN_PROXY: '1', PUERTO: '4000' })).toMatchObject({ puerto: 4000, confiarEnProxy: true });
  });
  it('nombra las variables que faltan', () => {
    expect(() => leerConfig({})).toThrow(/DATABASE_URL/);
    expect(() => leerConfig({})).toThrow(/DATABASE_URL_ADMIN/);
  });
  it('rechaza un puerto que no es número', () => {
    expect(() => leerConfig({ ...base, PUERTO: 'abc' })).toThrow(/PUERTO/);
  });
});
