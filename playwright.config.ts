import { defineConfig, devices } from '@playwright/test';

// Not Astro's default port, so a dev server you have open is never tested by mistake.
const PORT = 4329;
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  // One browser at a time: drawing 3D without a graphics card uses every core.
  workers: 1,
  // Software drawing takes twice as long when something else uses the machine.
  timeout: 90_000,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // The full browser, not the headless shell: the prototype was checked with it.
        channel: 'chromium',
        launchOptions: {
          // WebGL without a graphics card. Slow: never judge smoothness from these runs.
          args: [
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist'
          ]
        }
      }
    }
  ],
  webServer: {
    // A separate build with the test hooks in src/landing/hooks.ts; the real one has none.
    // --ignore-lock keeps Astro in the foreground. When an AI agent runs it, Astro
    // otherwise detaches the server and Playwright cannot wait for it or stop it.
    command: `PUBLIC_LANDING_HOOKS=1 pnpm exec astro build --outDir dist-test && pnpm exec astro preview --outDir dist-test --ignore-lock --host 127.0.0.1 --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000
  }
});
