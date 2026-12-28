// The greeting: dots gather into him, liquid brings the colour and the name, then he waves.
import { expect, test, type Page } from '@playwright/test';
import { animated, PAGE, STARTS } from './hooks';

declare global {
  interface Window {
    stages: string[];
    highest: number;
    early: string[];
  }
}

const stage = (page: Page) => page.evaluate(() => document.documentElement.dataset.intro ?? 'over');
const reaches = (page: Page, name: string) =>
  page.waitForFunction((n) => window.stages.includes(n), name, STARTS);
const outfit = (page: Page) =>
  page.locator('.outfits button').evaluateAll((all) =>
    all.findIndex((button) => button.getAttribute('aria-pressed') === 'true')
  );
/** The 3D stays away until the returned function is called. */
async function holdModel(page: Page) {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.glb', async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  return release;
}
/** Drawing here takes longer than the four seconds a visitor waits at most. */
const waitsLonger = (page: Page) =>
  page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.intro { animation: none !important }';
      document.head.append(style);
    })
  );

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await page.addInitScript(() => {
    window.stages = [];
    window.highest = 0;
    window.early = [];
    const note = () => {
      const now = document.documentElement?.dataset.intro ?? 'over';
      if (window.stages.at(-1) !== now) window.stages.push(now);
    };
    new MutationObserver(note).observe(document, {
      attributes: true, subtree: true, attributeFilter: ['data-intro']
    });
    const look = () => {
      const hooks = window.__landing;
      if (hooks) {
        window.highest = Math.max(window.highest, hooks.raised());
        if (document.documentElement.dataset.intro) window.early.push(...hooks.loaded());
      }
      requestAnimationFrame(look);
    };
    look();
  });
});

test('dots, liquid, a wave, and then the page as it always is, once per visit', async ({ page }) => {
  await waitsLonger(page);
  await page.goto(PAGE);
  await expect(page.locator('canvas.intro')).toBeVisible();
  await reaches(page, 'over');
  expect(await page.evaluate(() => window.stages)).toEqual(['dots', 'liquid', 'wave', 'over']);
  expect(await page.evaluate(() => window.highest)).toBeGreaterThan(0.9);
  expect(await page.evaluate(() => window.early), 'sections wait').toEqual([]);
  await expect(page.locator('canvas.intro')).toHaveCount(0);
  await page.waitForFunction(() => window.__landing.loaded().includes('Engineer'), null, STARTS);
  const after = await page.evaluate(() => {
    window.__landing.at(0);
    return window.__landing.posture();
  });

  await page.reload();
  expect(await stage(page)).toBe('over');
  await animated(page);
  await page.waitForFunction(() => window.__landing, null, STARTS);
  // He breathes: everything his hand and head do while he just stands there
  const usual = await page.evaluate(() => {
    window.__landing.at(0);
    return Array.from({ length: 25 }, () => {
      window.__landing.play(0.4);
      return window.__landing.posture();
    });
  });
  after.forEach((value, i) => {
    const values = usual.map((posture) => posture[i]);
    expect(value).toBeGreaterThan(Math.min(...values) - 0.005);
    expect(value).toBeLessThan(Math.max(...values) + 0.005);
  });
  expect(await page.evaluate(() => window.highest)).toBe(0);
});

for (const [name, act] of [
  ['a click', (page: Page) => page.mouse.click(300, 200)],
  ['a key', (page: Page) => page.keyboard.press('Shift')],
  ['the wheel', (page: Page) => page.mouse.wheel(0, 40)],
  ['a finger', (page: Page) => page.dispatchEvent('main', 'touchstart')]
] as const) {
  test(`${name} ends the dots at once`, async ({ page }) => {
    const release = await holdModel(page);
    await waitsLonger(page);
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    expect(await stage(page)).toBe('dots');
    await act(page);
    await expect.poll(() => stage(page)).toBe('over');
    await expect(page.locator('canvas.intro')).toHaveCount(0);
    release();
    await animated(page);
    expect(await page.evaluate(() => window.stages)).toEqual(['dots', 'over']);
  });
}

test('a click lets his hand sink and leaves his outfit; the next one changes it', async ({ page }) => {
  await waitsLonger(page);
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__landing?.raised() > 0.9, null, STARTS);
  const before = await outfit(page);
  await page.mouse.click(300, 200);
  await reaches(page, 'over');
  expect(await outfit(page)).toBe(before);
  expect(await page.evaluate(() => window.__landing.raised())).toBe(0);
  await page.mouse.click(300, 200);
  expect(await outfit(page)).toBe(before + 1);
});

test('scrolling away in the middle of the wave ends it softly', async ({ page }) => {
  await waitsLonger(page);
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__landing?.raised() > 0.9, null, STARTS);
  await page.evaluate(() => {
    const seen = ((window as any).seen = [] as number[]);
    const look = () => {
      seen.push(window.__landing.raised());
      requestAnimationFrame(look);
    };
    look();
  });
  await page.mouse.wheel(0, 300);
  await reaches(page, 'over');
  const seen = await page.evaluate(() => (window as any).seen as number[]);
  const steps = seen.slice(1).map((value, i) => seen[i] - value);
  expect(Math.max(...steps)).toBeLessThan(0.25);
  expect(await page.evaluate(() => window.__landing.raised())).toBe(0);
});

test('links work under the dots, and going back shows no greeting', async ({ page }) => {
  await holdModel(page);
  await waitsLonger(page);
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  expect(await stage(page)).toBe('dots');
  await page.locator('nav.menu').hover();
  await page.locator('nav.menu a[href="#painter"]').click();
  await expect(page).toHaveURL(`${PAGE}#painter`);
  await expect.poll(() => stage(page)).toBe('over');

  await page.goto('about:blank');
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.goto('/blog');
  await page.evaluate(() => sessionStorage.clear());
  await page.goBack({ waitUntil: 'domcontentloaded' });
  expect(await stage(page)).toBe('over');
});

test('nobody waits longer than four seconds for slow 3D', async ({ page }) => {
  const release = await holdModel(page);
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  expect(await stage(page)).toBe('dots');
  await expect.poll(() => stage(page), { timeout: 4000 }).toBe('over');
  await expect(page.locator('.poster img')).toBeVisible();
  release();
  await animated(page);
  expect(await page.evaluate(() => window.stages)).toEqual(['dots', 'over']);
});

test('without its scripts the cover still goes away', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort());
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  const cover = page.locator('canvas.intro');
  await expect(cover).toBeVisible();
  await expect(cover).toBeHidden({ timeout: 6000 });
});

test('when the 3D fails the still picture shows at once', async ({ page }) => {
  await waitsLonger(page);
  await page.route('**/*.glb', (route) => route.abort());
  await page.goto(PAGE);
  await expect.poll(() => stage(page)).toBe('over');
  await expect(page.locator('.poster img')).toBeVisible();
});

test('slow devices get the wave without the liquid', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 2 }));
  await waitsLonger(page);
  await page.goto(PAGE);
  await reaches(page, 'over');
  expect(await page.evaluate(() => window.stages)).toEqual(['dots', 'wave', 'over']);
  expect(await page.evaluate(() => window.highest)).toBeGreaterThan(0.9);
});

test('no greeting with reduced motion, or for a link into the page', async ({ page }) => {
  await page.goto(`${PAGE}#painter`, { waitUntil: 'domcontentloaded' });
  expect(await stage(page)).toBe('over');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('about:blank');
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  expect(await stage(page)).toBe('over');
  await expect(page.locator('canvas.intro')).toBeHidden();
});
