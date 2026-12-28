import { expect, test } from '@playwright/test';
import { JOBS, PAGE as TEXT, STOPS } from '../content';
import { animated, at, frames, headTurn, open, PAGE, STARTS } from './hooks';

test.describe('animated page', () => {
  test('each section shows its own text, pose and colour', async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    await open(page);

    for (const [time, pose, colour, text] of [
      [0, 'idle', null, null],
      [3, 'sit', 0, JOBS[0].company],
      [6.25, 'lounge', 1, TEXT.headlines.cat],
      [8, 'paint', 2, TEXT.headlines.painter],
      [12.4, 'idle', 3, TEXT.headlines.traveller]
    ] as const) {
      // Section, colour and gear always change together
      expect(await at(page, time)).toMatchObject({ pose, backdrop: colour, outfit: colour });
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
    await expect(page.locator('.panel.on')).toContainText(JOBS[0].company);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => window.__landing.time() === 0, null, STARTS);
    await expect(page.locator('.panel.on')).toHaveCount(0);
  });

  test('the paper is one flat colour, without grain', async ({ page }) => {
    await open(page);
    const colours = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
      return new Set(new Uint32Array(pixels.buffer)).size;
    }, (await page.screenshot({ clip: { x: 10, y: 500, width: 80, height: 80 } })).toString('base64'));
    expect(colours).toBe(1);
  });

  test('someone already reading keeps their place when it starts', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/*.glb', (route) => held.then(() => route.continue()));
    await page.goto(`${PAGE}#painter`);
    await expect(page.getByRole('region', { name: TEXT.headlines.painter })).toBeInViewport();
    release();
    await animated(page);
    await expect(page.locator('.panel.on h2')).toHaveText(TEXT.headlines.painter);
  });

  test('his head does not spin while the page rests', async ({ page }) => {
    test.slow();
    await open(page);
    await page.mouse.move(1000, 300); // turned a little, so any adding up shows
    for (const time of [0, 3, 6.25, 8, 12.4]) {
      await at(page, time);
      // In Cat he first turns to the yarn; let that finish
      await page.evaluate(() => window.__landing.play(6));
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

    test('every passport page fits and names its city', async ({ page }) => {
      await open(page);
      const count = await page.locator('.stops > li').count();
      for (const i of Array.from({ length: count }, (_, i) => i)) {
        await page.locator('.traveller a').nth(i).focus();
        const card = page.locator('.stops > li').nth(i);
        await expect(card).toHaveCSS('opacity', '1', STARTS);
        const { y, height } = (await card.boundingBox())!;
        expect(y, `page ${i}`).toBeGreaterThanOrEqual(0);
        expect(y + height, `page ${i}`).toBeLessThanOrEqual(viewport.height);
        // The city's heading is for screen readers, so the button or the stamp has to show it
        await expect(card.locator('a:visible, .stamp:visible').first()).toContainText(STOPS[i].city, { ignoreCase: true });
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
    await expect(page.getByRole('region', { name: TEXT.headlines.cat })).toBeInViewport();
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
    for (const [from, rest] of [[3.3, 3], [6.1, 6.25], [8.5, 9.4]]) {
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
      // The work log's text has its own test, in landing-engineer.spec.ts
      for (const box of await page.locator('.panel.on :is(h2, li.on)').all()) {
        const { x, width } = (await box.boundingBox())!;
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + width).toBeLessThanOrEqual(390);
      }
    }
  });
});
