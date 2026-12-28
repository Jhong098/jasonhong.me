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

/** As if the visitor had seen the greeting before. landing-intro.spec.ts tests it. */
export const skipGreeting = (page: Page) =>
  page.addInitScript(() => sessionStorage.setItem('greeted', '1'));

/** Opens the animated page and waits until every section has loaded. */
export async function open(page: Page, address = PAGE) {
  await skipGreeting(page);
  await page.goto(address);
  await animated(page);
  await page.waitForFunction(() => window.__landing, null, STARTS);
  await page.evaluate(() => window.__landing.loadAll());
}

export const at = (page: Page, time: number) =>
  page.evaluate((t) => window.__landing.at(t), time);

/** Lets the page draw a number of frames. */
export async function frames(page: Page, count: number) {
  const from = await page.evaluate(() => window.__landing.frames());
  await page.waitForFunction(
    (n) => {
      window.__landing.wake(); // it rests when the visitor does nothing for long
      return window.__landing.frames() >= n;
    },
    from + count,
    STARTS
  );
}

/** Scrolls there like a visitor and waits for the page to arrive. */
export async function scrollTo(page: Page, time: number) {
  await page.evaluate((t) => window.__landing.jump(t), time);
  await page.waitForFunction((t) => Math.abs(window.__landing.time() - t) < 0.02, time, STARTS);
}

export const headTurn = (page: Page) => page.evaluate(() => window.__landing.headTurn());
