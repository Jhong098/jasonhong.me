import { expect, test, type Page } from '@playwright/test';
import { at, open } from './hooks';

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

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the city stands still while the jobs are read', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 400 });
    await open(page);
    expect(await city(page, 4.2)).toEqual(await city(page, 1.9));
  });
});
