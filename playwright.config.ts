import { defineConfig, devices } from '@playwright/test';

const PORT = 4191;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: { locale: 'sk-SK', baseURL: `http://localhost:${PORT}` },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // 3D sa kreslí na grafickej karte; softvérovo sú testy desaťkrát pomalšie.
        channel: 'chromium',
        launchOptions: { args: ['--enable-gpu', '--use-angle=metal'] },
      },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
  },
});
