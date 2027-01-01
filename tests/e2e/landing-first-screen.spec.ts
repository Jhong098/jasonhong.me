import { expect, test, type Page } from '@playwright/test';
import { PAGE as TEXT } from '../content';
import { at, open, STARTS } from './hooks';

const worn = (page: Page) => page.locator('.outfits [aria-pressed=true]');
/** Share of a part of the screen that is close to a colour. */
async function share(
  page: Page,
  colour: [number, number, number],
  clip = { x: 150, y: 260, width: 160, height: 120 }
) {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(
    async ([data, [r, g, b]]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let close = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (Math.hypot(pixels[i] - r, pixels[i + 1] - g, pixels[i + 2] - b) < 60) close++;
      }
      return close / (pixels.length / 4);
    },
    [png, colour] as const
  );
}

test('a click changes the outfit, a drag does not, and the buttons choose one', async ({ page }) => {
  await open(page);
  await page.mouse.move(60, 400);
  await page.mouse.down();
  await page.mouse.move(300, 420, { steps: 5 });
  await page.mouse.up();
  await expect(worn(page)).toHaveText(TEXT.outfits.engineer);
  await page.mouse.click(60, 400);
  await expect(worn(page)).toHaveText(TEXT.outfits.cat);
  await page.getByRole('button', { name: TEXT.outfits.painter }).click();
  await expect(worn(page)).toHaveText(TEXT.outfits.painter);
  expect(await at(page, 0)).toMatchObject({ outfit: 2 });
  // Scrolling puts his own things on, and the choice is there again on the way back
  expect(await at(page, 0.5)).toMatchObject({ outfit: null });
  expect(await at(page, 3)).toMatchObject({ outfit: 0 });
  await expect(page.locator('.outfits')).toBeHidden(STARTS);
  expect(await at(page, 0)).toMatchObject({ outfit: 2 });
});

test('the liquid follows the cursor in the colour of the outfit, and nowhere else', async ({ page }) => {
  test.slow(); // reads the picture back five times
  await open(page);
  await page.evaluate(() => window.__landing.pinQuality('low'));
  const [blue, yellow] = [[30, 60, 170], [255, 203, 61]] as [number, number, number][];
  await at(page, 0);
  expect(await share(page, blue)).toBeLessThan(0.02);
  await page.evaluate(() => window.__landing.stroke([0.1, 0.45], [0.3, 0.45], 12));
  expect(await share(page, blue)).toBeGreaterThan(0.5);
  await page.getByRole('button', { name: TEXT.outfits.painter }).click();
  await page.evaluate(() => window.__landing.stroke([0.1, 0.45], [0.3, 0.45], 12));
  expect(await share(page, yellow)).toBeGreaterThan(0.4);
  await at(page, 1.1);
  await page.evaluate(() => window.__landing.stroke([0.1, 0.45], [0.3, 0.45], 12));
  await at(page, 8);
  expect(await share(page, blue)).toBeLessThan(0.02);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('no liquid, but a tap still changes the outfit', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    await page.evaluate(() => window.__landing.stroke([0.1, 0.2], [0.9, 0.2], 12));
    expect(await share(page, [30, 60, 170], { x: 40, y: 110, width: 310, height: 120 })).toBeLessThan(0.02);
    await page.touchscreen.tap(195, 500);
    await expect(worn(page)).toHaveText(TEXT.outfits.cat);
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('no liquid, but outfits can still be tried on', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.__landing.stroke([0.1, 0.45], [0.3, 0.45], 12));
    expect(await share(page, [30, 60, 170])).toBeLessThan(0.02);
    await page.mouse.click(60, 400);
    await expect(worn(page)).toHaveText(TEXT.outfits.cat);
  });
});
