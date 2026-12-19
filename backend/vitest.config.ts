import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Las pruebas usan el código fuente de compartido, no su dist (que puede estar desactualizado).
  resolve: {
    alias: { '@cupos/compartido': fileURLToPath(new URL('../compartido/src/index.ts', import.meta.url)) },
  },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/servidor.ts', 'src/cli/**'],
      thresholds: { lines: 80, branches: 80, functions: 80, statements: 80 },
    },
    projects: [
      { extends: true, test: { name: 'unit', include: ['src/**/*.test.ts'] } },
      {
        extends: true,
        test: {
          name: 'integracion',
          include: ['test/**/*.int.test.ts'],
          globalSetup: ['test/preparar-db.ts'],
          testTimeout: 20000,
          hookTimeout: 60000,
        },
      },
    ],
  },
});
