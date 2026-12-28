import { expect, type Page } from '@playwright/test';
import type { LandingHooks } from '../../src/landing/hooks';

declare global {
  interface Window {
    __landing: LandingHooks;
  }
}

export const PAGE = '/landing-preview';
/** Drawing without a graphics card is slow, so waiting for the first picture is too. */
export const STARTS = { timeout: 30_000 };

export const animated = (page: Page) =>
  expect(page.locator('html')).toHaveClass(/animated/, STARTS);

export async function open(page: Page, address = PAGE) {
  await page.goto(address);
  await animated(page);
  await page.waitForFunction(() => window.__landing, null, STARTS);
}

export const at = (page: Page, time: number) =>
  page.evaluate((t) => window.__landing.at(t), time);

/** Lets the page draw a number of frames. */
export async function frames(page: Page, count: number) {
  const from = await page.evaluate(() => window.__landing.frames());
  await page.waitForFunction((n) => window.__landing.frames() >= n, from + count, STARTS);
}

export const headTurn = (page: Page) => page.evaluate(() => window.__landing.headTurn());
