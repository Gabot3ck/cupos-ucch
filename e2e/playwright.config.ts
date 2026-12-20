import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Sin BASE_URL levanta la API y la interfaz ya compiladas, con la base de desarrollo
// (npm run db:levantar). Con BASE_URL prueba una instalación existente.
const externa = process.env.BASE_URL;
const enCi = Boolean(process.env.CI);
const raiz = fileURLToPath(new URL('..', import.meta.url));
if (!externa) process.loadEnvFile(`${raiz}/.env.example`);

export default defineConfig({
  testDir: 'pruebas',
  outputDir: '../test-results',
  forbidOnly: enCi,
  retries: enCi ? 1 : 0,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]],
  use: {
    baseURL: externa ?? 'http://127.0.0.1:4173',
    locale: 'es-CL',
    viewport: { width: 1366, height: 900 },
    trace: 'retain-on-failure',
    // En local usa el Chrome instalado; la CI descarga Chromium.
    ...(enCi ? {} : { channel: 'chrome' }),
  },
  webServer: externa
    ? []
    : [
        {
          command: 'npm run db:preparar -w @cupos/backend && npm run start -w @cupos/backend',
          cwd: raiz,
          url: 'http://localhost:3000/api/salud',
          env: { LIMITE_DEMOS_POR_HORA: '1000' },
          reuseExistingServer: !enCi,
        },
        {
          command: 'npm run preview -w @cupos/frontend -- --host 127.0.0.1 --port 4173 --strictPort',
          cwd: raiz,
          url: 'http://127.0.0.1:4173',
          reuseExistingServer: false,
        },
      ],
});
