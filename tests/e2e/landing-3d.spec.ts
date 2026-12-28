import { expect, test, type Page } from '@playwright/test';
import type { LandingHooks } from '../../src/landing/hooks';

declare global {
  interface Window {
    __landing: LandingHooks;
  }
}

const PAGE = '/landing-preview';
/** Drawing without a graphics card is slow, so waiting for the first picture is too. */
const STARTS = { timeout: 30_000 };

const animated = (page: Page) => expect(page.locator('html')).toHaveClass(/animated/, STARTS);

async function open(page: Page, address = PAGE) {
  await page.goto(address);
  await animated(page);
  await page.waitForFunction(() => window.__landing, null, STARTS);
}
const at = (page: Page, time: number) => page.evaluate((t) => window.__landing.at(t), time);
/** Lets the page draw a number of frames. */
async function frames(page: Page, count: number) {
  const from = await page.evaluate(() => window.__landing.frames());
  await page.waitForFunction((n) => window.__landing.frames() >= n, from + count, STARTS);
}
const headTurn = (page: Page) => page.evaluate(() => window.__landing.headTurn());

test.describe('animated page', () => {
  test('each section shows its own text, pose and colour', async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    await open(page);

    for (const [time, pose, colour, text] of [
      [0, 'idle', 'paper', null],
      [3, 'sit', '0', 'Amazon'],
      [6.25, 'lounge', '1', 'I answer to cats.'],
      [8, 'paint', '2', 'I paint and draw.'],
      [12.4, 'idle', '3', 'I travel to eat and look around.']
    ] as const) {
      expect((await at(page, time)).pose).toBe(pose);
      await expect(page.locator('html')).toHaveAttribute('data-backdrop', colour);
      const shown = page.locator('.panel.on');
      await expect(shown).toHaveCount(text ? 1 : 0);
      if (text) {
        await expect(shown).toContainText(text);
        await expect(shown).toHaveCSS('opacity', '1');
      }
    }
    expect(problems).toEqual([]);
  });

  test('scrolling moves the story there and back', async ({ page }) => {
    await open(page);
    await page.evaluate(() => scrollTo(0, innerHeight * 4));
    await page.waitForFunction(() => window.__landing.time() > 2, null, STARTS);
    await expect(page.locator('.panel.on')).toContainText('Amazon');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => window.__landing.time() === 0, null, STARTS);
    await expect(page.locator('.panel.on')).toHaveCount(0);
  });

  test('someone already reading keeps their place when it starts', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/*.glb', (route) => held.then(() => route.continue()));
    await page.goto(`${PAGE}#painter`);
    await expect(page.getByRole('heading', { name: 'I paint and draw.' })).toBeInViewport();
    release();
    await animated(page);
    await expect(page.locator('.panel.on')).toHaveText('I paint and draw.');
  });

  test('his head does not spin while the page rests', async ({ page }) => {
    await open(page);
    await page.mouse.move(1000, 300); // turned a little, so any adding up shows
    for (const time of [0, 3, 6.25, 8, 12.4]) {
      await at(page, time);
      await frames(page, 2);
      const before = await headTurn(page);
      await frames(page, 16);
      expect(Math.abs((await headTurn(page)) - before), `at ${time}`).toBeLessThan(6);
    }
  });

  test('his head follows the cursor', async ({ page }) => {
    await open(page);
    const sideways = async (x: number) => {
      await page.mouse.move(x, 360);
      await at(page, 0);
      return page.evaluate(() => window.__landing.headSideways());
    };
    const middle = await sideways(640);
    expect(await sideways(0)).toBeLessThan(middle - 10);
    expect(await sideways(1279)).toBeGreaterThan(middle + 10);
  });

  test('the keyboard reaches every link and brings its section into view', async ({ page }) => {
    await open(page);
    const links = page.locator('.traveller a');
    const count = await links.count();
    expect(count).toBeGreaterThan(1);
    for (const i of [0, count - 1]) {
      await links.nth(i).focus();
      await expect(page.locator('.stops > li').nth(i)).toHaveClass(/\bon\b/, STARTS);
      await expect(links.nth(i)).toBeInViewport();
    }
    const contact = page.getByRole('navigation', { name: 'Contact' }).getByRole('link').first();
    await contact.focus();
    await expect(contact).toBeInViewport();
  });

  test('comes only from this site and stays inside the memory limit', async ({ page, baseURL }) => {
    const outside: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (/^https?:/.test(url) && !url.startsWith(baseURL!)) outside.push(url);
    });
    await open(page);
    expect(outside).toEqual([]);
    expect(await page.evaluate(() => window.__landing.pictureBytes())).toBeLessThan(120_000_000);
  });
});

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test.describe(`${viewport.width}px wide`, () => {
    test.use({ viewport });

    test('every passport page fits and leaves the headline free', async ({ page }) => {
      await open(page);
      const count = await page.locator('.stops > li').count();
      for (const i of Array.from({ length: count }, (_, i) => i)) {
        await page.locator('.traveller a').nth(i).focus();
        const card = page.locator('.stops > li').nth(i);
        await expect(card).toHaveCSS('opacity', '1', STARTS);
        const [a, b] = [(await card.boundingBox())!, (await page.locator('.traveller h2').boundingBox())!];
        const apart = a.y >= b.y + b.height || b.y >= a.y + a.height;
        expect(apart, `page ${i}`).toBe(true);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.y + a.height).toBeLessThanOrEqual(viewport.height);
      }
    });
  });
}

test.describe('falls back to the plain page', () => {
  test('when the graphics context is lost, in the same section', async ({ page }) => {
    await open(page);
    await at(page, 6.25);
    await page.evaluate(() => window.__landing.loseContext());
    await expect(page.locator('html')).not.toHaveClass(/animated/);
    await expect(page.getByRole('heading', { name: 'I answer to cats.' })).toBeInViewport();
    await expect(page.locator('canvas.stage')).toBeHidden();
    const stopped = await page.evaluate(() => window.__landing.frames());
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__landing.frames())).toBe(stopped);
  });

  test('when the model cannot be loaded', async ({ page }) => {
    await page.route('**/*.glb', (route) => route.abort());
    const failed = page.waitForEvent('console', (m) => m.text().includes('could not start'));
    await page.goto(PAGE);
    await failed;
    await expect(page.locator('html')).not.toHaveClass(/animated/);
    await expect(page.locator('.poster img')).toBeVisible();
    await expect(page.locator('.jobs li').first()).toBeVisible();
  });

  test('without WebGL, and does not fetch the 3D code', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    const fetched: string[] = [];
    page.on('request', (request) => fetched.push(request.url()));
    await page.goto(PAGE, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).not.toHaveClass(/animated/);
    await expect(page.locator('.poster img')).toBeVisible();
    expect(fetched.filter((url) => /\.(glb|wasm)/.test(url))).toEqual([]);
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('shows still pictures only', async ({ page }) => {
    await open(page);
    const state = () =>
      page.evaluate(() => [
        window.__landing.time(),
        ...window.__landing.camera(),
        window.__landing.headTurn()
      ]);
    // One in Engineer, seen through his eyes; one where he looks at the cat; one from the side
    for (const [from, rest] of [[3.3, 3], [6.1, 6.25], [8.5, 10]]) {
      await page.evaluate((t) => window.__landing.jump(t), from);
      await page.waitForFunction((t) => window.__landing.time() === t, rest, STARTS);
      await frames(page, 2);
      const before = await state();
      await page.mouse.move(20 + rest, 20);
      await frames(page, 8);
      const after = await state();
      after.forEach((value, i) => expect(value, `part ${i} at ${rest}`).toBeCloseTo(before[i], 4));
    }
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('nothing is wider than the screen in any section', async ({ page }) => {
    await open(page);
    for (const time of [0, 3, 6.25, 8, 12.4]) {
      await at(page, time);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      for (const box of await page.locator('.panel.on :is(h2, li.on, .jobs)').all()) {
        const { x, width } = (await box.boundingBox())!;
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + width).toBeLessThanOrEqual(390);
      }
    }
  });
});
