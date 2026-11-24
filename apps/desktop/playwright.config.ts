import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests of the real desktop app (issue #78): Playwright launches the built app
 * (`pnpm --filter @game-learning/desktop build` first) with its own config folder, so they
 * never touch a player's settings or progress. Run: pnpm --filter @game-learning/desktop e2e
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1, // one app at a time: the app allows a single instance per config folder
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { trace: 'retain-on-failure' },
});
