import { expect, test, type Page } from '@playwright/test';
import { at, open, STARTS } from './hooks';

type Pans = [x: number, y: number][];
/** How far each layer has moved: sky, mountain, far towers, near blocks, roof. */
const city = async (page: Page, time: number) => {
  await at(page, time);
  return (await page.evaluate(() => window.__landing.inspect('Engineer')?.city)) as Pans;
};

test('nearer layers move further, and scrolling back undoes it', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await open(page);
  const times = [0.7, 1.4, 1.9, 5];
  const there: Pans[] = [];
  for (const time of times) there.push(await city(page, time));
  const [standing, sitting, reading, done] = there;
  const up = sitting.map(([, y], i) => y - standing[i][1]);
  expect(up[3], 'near blocks rise more than far towers').toBeGreaterThan(up[2] + 5);
  expect(up[2], 'towers rise more than the mountain').toBeGreaterThan(up[1] + 5);

  const side = done.map(([x], i) => x - reading[i][0]);
  expect(side[0]).toBeGreaterThan(0);
  expect(side[1]).toBeGreaterThan(side[0]);
  expect(side[2]).toBeGreaterThan(side[1] + 10);
  expect(side[3]).toBeGreaterThan(side[2] + 20);
  expect(side[4], 'the Space Needle stays behind the same part of the roof').toBe(side[3]);

  const back: Pans[] = [];
  for (const time of [...times].reverse()) back.unshift(await city(page, time));
  expect(back).toEqual(there);
});

for (const [name, viewport] of [
  ['desktop', { width: 1280, height: 720 }],
  ['phone', { width: 390, height: 844 }]
] as const) {
  test(`the work log can be read in front of the city on a ${name}`, async ({ page }, info) => {
    test.slow();
    await page.setViewportSize(viewport);
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('medium'));
    let worst = 21;
    for (const time of [2.02, 3.3, 4.8]) {
      await at(page, time);
      await at(page, time);
      // Wait for the text to slide to its place, then take it away and look at what is behind it
      const log = page.locator('.log');
      await expect.poll(() => log.evaluate((e) => e.getAnimations({ subtree: true }).filter((a) => a.effect!.getTiming().iterations === 1).length), STARTS).toBe(0);
      const texts = await log.evaluate((element) => {
        const list = element.matches('.list');
        const found = [...element.querySelectorAll<HTMLElement>(list ? '.jobs h3, .jobs .role, .jobs .years' : '.tabs button, .now h3, .now .years, .now p span')];
        // The letters alone: a tab's box also holds the bright rim of its glass
        const lines = (text: Element) => {
          const range = document.createRange();
          range.selectNodeContents(text);
          return [...range.getClientRects()];
        };
        return found.flatMap((text) =>
          lines(text).map(({ x, y, width, height }) => ({ x, y, width, height, colour: getComputedStyle(text).color }))
        ).filter(({ x, y, width, height }) => width > 2 && x >= 0 && y >= 0 && x + width <= innerWidth && y + height <= innerHeight);
      });
      expect(texts.length).toBeGreaterThan(5);
      await log.evaluate((element) => (element.style.visibility = 'hidden'));
      const png = (await page.screenshot()).toString('base64');
      await log.evaluate((element) => (element.style.visibility = ''));
      const lowest = await page.evaluate(async ([data, boxes]) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        context.drawImage(image, 0, 0);
        const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
        const light = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
        return Math.min(
          ...boxes.map(({ x, y, width, height, colour }) => {
            const { data: pixels } = context.getImageData(x, y, width, height);
            let behind = 0;
            for (let i = 0; i < pixels.length; i += 4) behind = Math.max(behind, light(pixels[i], pixels[i + 1], pixels[i + 2]));
            const [r, g, b] = colour.match(/[\d.]+/g)!.map(Number);
            return (light(r, g, b) + 0.05) / (behind + 0.05);
          })
        );
      }, [png, texts] as const);
      worst = Math.min(worst, lowest);
    }
    info.annotations.push({ type: 'lowest contrast', description: worst.toFixed(2) });
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });
}

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the city stands still while the log is read', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 400 });
    await open(page);
    expect(await city(page, 4.2)).toEqual(await city(page, 1.9));
  });
});
