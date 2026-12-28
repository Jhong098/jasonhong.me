// The page draws only while there is something to see, keeps within its memory, and has each
// section on the graphics card before it is first drawn.
import { expect, test, type Page } from '@playwright/test';
import { at, frames, open, PAGE, scrollTo, STARTS } from './hooks';

/** One place in each part, and between them. */
const WAY = [0.1, 0.8, 1.4, 2, 3.4, 5.1, 5.6, 6.2, 7.3, 7.8, 8.3, 9.2, 10.4, 10.9, 11.4, 12.4];
const LIMIT = 120_000_000;
const MB = 1e6;

const drawn = (page: Page) => page.evaluate(() => window.__landing.frames());
const rests = (page: Page) => page.waitForFunction(() => !window.__landing.running(), null, STARTS);
const runs = (page: Page) => page.waitForFunction(() => window.__landing.running(), null, STARTS);
/** Everything that has loaded is ready, which also draws. */
const prepared = (page: Page) => page.evaluate(() => window.__landing.prepared());
/** Nothing is drawn for a while. */
async function drawsNothing(page: Page) {
  await prepared(page);
  const before = await drawn(page);
  await page.waitForTimeout(1500);
  expect(await drawn(page)).toBe(before);
}

test.describe('it draws nothing', () => {
  test.use({ viewport: { width: 640, height: 400 } });

  test('once the visitor does nothing, in any section, and starts again', async ({ page }) => {
    test.slow();
    await open(page);
    for (const place of [0, 3.4, 12]) {
      await scrollTo(page, place);
      await rests(page);
      await drawsNothing(page);
    }
    await page.mouse.move(100, 100);
    await runs(page);
    await rests(page);
    await page.mouse.wheel(0, -300);
    await runs(page);
    const before = await page.evaluate(() => window.__landing.time());
    await frames(page, 3);
    expect(await page.evaluate(() => window.__landing.time())).toBeLessThan(before);
  });

  test('in a tab that is not on show', async ({ page }) => {
    await open(page);
    const hide = (hidden: boolean) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { value, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await prepared(page);
    await page.mouse.move(100, 100); // it may rest by now on a slow machine
    await runs(page);
    await hide(true);
    await drawsNothing(page);
    await hide(false);
    await runs(page);
  });

  test('behind the diary, even while the visitor reads in it', async ({ page }) => {
    await open(page, `${PAGE}#diary`);
    await expect(page.locator('dialog.diary')).toHaveClass(/full/, STARTS);
    await rests(page);
    await page.mouse.move(300, 200);
    await page.mouse.wheel(0, 200);
    await rests(page);
    await drawsNothing(page);
    await page.keyboard.press('Escape');
    await runs(page);
  });

  test('sooner with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.evaluate((time) => window.__landing.jump(time), 6.2);
    await runs(page);
    const start = Date.now();
    await rests(page);
    await drawsNothing(page);
    expect(Date.now() - start).toBeLessThan(15_000);
  });
});

test('nothing new goes to the graphics card when a section first appears', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 480, height: 270 });
  await page.addInitScript(() => {
    const sent = ((window as any).sent = [] as string[]);
    const { linkProgram, texImage2D } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function (this: WebGL2RenderingContext, program) {
      sent.push('a shader');
      linkProgram.call(this, program);
    };
    WebGL2RenderingContext.prototype.texImage2D = function (this: WebGL2RenderingContext, ...args: any[]) {
      const image = args.at(-1);
      // Small ones are drawn again as they change: the code in his glasses, painted marks
      const size = image?.width * image?.height;
      if (size > 512 * 512) sent.push(`an image of ${image.width} x ${image.height}`);
      (texImage2D as (...all: any[]) => void).apply(this, args);
    } as typeof texImage2D;
  });
  await open(page);
  await page.evaluate(() => window.__landing.pinQuality('medium'));
  await page.waitForFunction(() => window.__landing.inspect('Painter')?.ready, null, STARTS);
  await prepared(page);
  const late: string[] = [];
  for (const place of WAY) {
    await page.evaluate(() => ((window as any).sent.length = 0));
    await at(page, place);
    for (const what of await page.evaluate(() => (window as any).sent as string[])) late.push(`${what} at ${place}`);
  }
  expect(late).toEqual([]);
});

for (const [name, device, level] of [
  ['a phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }, 'medium']
] as const) {
  test.describe(name, () => {
    test.use(device);

    test('everything on the graphics card stays within the limit', async ({ page }, info) => {
      test.slow();
      await open(page, `${PAGE}?stats`);
      await page.evaluate((quality) => window.__landing.pinQuality(quality), level);
      await page.waitForFunction(() => window.__landing.inspect('Painter')?.ready, null, STARTS);
      await prepared(page);
      let most = 0;
      const seen: string[] = [];
      for (const place of [0.1, 3.4, 6.2, 9.2, 12]) {
        await at(page, place);
        await frames(page, 1);
        const gpu = (await page.evaluate(() => window.__landing.gpu()))!;
        most = Math.max(most, gpu.total);
        const { buffers, canvas, textures, models, total, calls, triangles } = gpu;
        seen.push(
          `${place}: ${Math.round(total / MB)} MB (screen ${Math.round((buffers + canvas) / MB)}, ` +
            `images ${Math.round(textures / MB)}, models ${(models / MB).toFixed(1)}), ${calls} draws, ${triangles} triangles`
        );
      }
      info.annotations.push({ type: 'graphics', description: seen.join('\n') });
      expect(most, seen.join('\n')).toBeGreaterThan(20 * MB); // it did count
      expect(most, seen.join('\n')).toBeLessThanOrEqual(LIMIT);
    });
  });
}

test('the readout is only there when asked for', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await open(page);
  await expect(page.locator('.stats')).toHaveCount(0);
  const before = asked.length;
  await open(page, `${PAGE}?stats`);
  await expect(page.getByText(/quality (high|medium|low)/)).toBeVisible();
  const readout = page.locator('.stats pre');
  await expect(readout).toContainText(/memory\s+\d+ MB/);
  await expect(readout).toContainText(/avatar\s+after \d+\.\d s/);
  await page.evaluate(() => navigator.clipboard.writeText('')).catch(() => {});
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(asked.slice(before).filter((url) => /stats[^?]*\.js/.test(url))).toHaveLength(1);
  expect(asked.slice(0, before).filter((url) => /stats[^?]*\.js/.test(url))).toEqual([]);
});

test('a phone starts at the middle level, with the small avatar and plain frosted glass', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true
  });
  const page = await context.newPage();
  // Slow frames here would lower it before it can be seen
  await page.addInitScript(() => Object.defineProperty(document, 'hidden', { value: true }));
  const models: string[] = [];
  page.on('request', (request) => request.url().endsWith('.glb') && models.push(new URL(request.url()).pathname));
  await open(page);
  expect(await page.evaluate(() => window.__landing.quality())).toBe('medium');
  expect(models.filter((path) => path.includes('avatar'))).toEqual([expect.stringMatching(/avatar-small/)]);
  await expect(page.locator('.menu .back')).not.toHaveClass(/lens/);
  await context.close();
});
