import { defineConfig } from 'vitest/config';

// Browser specs in tests/e2e belong to Playwright and throw if Vitest loads them.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts']
  }
});
