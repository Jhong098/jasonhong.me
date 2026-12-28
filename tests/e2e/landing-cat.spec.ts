import { expect, test, type Page } from '@playwright/test';
import { PAGE as TEXT } from '../content';
import { animated, at, open, PAGE, STARTS } from './hooks';

const IN_CAT = 6.25;

interface Cat {
  yarn: string;
  stroking: number;
  places: Record<'feather' | 'mouse' | 'yarn', { x: number; y: number }>;
}
const cat = (page: Page) =>
  page.evaluate(() => window.__landing.inspect('Cat')) as unknown as Promise<Cat>;
const play = (page: Page, seconds: number) =>
  page.evaluate((s) => window.__landing.play(s), seconds);
const size = { width: 480, height: 300 };
/** Pixels between two points given in shares of the screen. */
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot((a.x - b.x) * size.width, (a.y - b.y) * size.height);

async function openCat(page: Page) {
  await page.setViewportSize(size);
  await open(page);
  await page.evaluate(() => window.__landing.pinQuality('low'));
  await at(page, IN_CAT);
}

test('he strokes the cat, then the yarn rolls down and the cat bats it away', async ({ page }) => {
  await openCat(page);
  await play(page, 1.6);
  expect(await cat(page)).toMatchObject({ yarn: 'wait' });
  expect((await cat(page)).stroking).toBeGreaterThan(0.95);
  const shelf = (await cat(page)).places.yarn;
  await play(page, 5.5);
  expect(['set', 'bat']).toContain((await cat(page)).yarn);
  expect((await cat(page)).stroking, 'he lets go before the cat plays').toBeLessThan(0.05);
  await play(page, 4);
  const now = await cat(page);
  expect(now.yarn).toBe('rest');
  expect(now.places.yarn.y).toBeGreaterThan(shelf.y);
  // The yarn covers the page but cannot be clicked itself, and its headline is untouched
  await expect(page.locator('.yarn')).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.panel.on h2')).toBeVisible();
});

test('the feather, the mouse and the yarn can be clicked, with a hand cursor', async ({ page }) => {
  await openCat(page);
  await play(page, 11);
  for (const toy of ['feather', 'mouse', 'yarn'] as const) {
    const before = (await cat(page)).places[toy];
    const [x, y] = [before.x * size.width, before.y * size.height];
    await page.mouse.move(x, y);
    await expect(page.locator('html')).toHaveClass(/can-play/);
    await page.mouse.click(x, y);
    if (toy === 'yarn') expect((await cat(page)).yarn).toBe('back');
    await play(page, 0.3);
    expect(apart(before, (await cat(page)).places[toy]), toy).toBeGreaterThan(4);
  }
  await play(page, 3);
  expect(['bat', 'rest']).toContain((await cat(page)).yarn);
  await page.mouse.move(10, 10);
  await expect(page.locator('html')).not.toHaveClass(/can-play/);
});

test('the keyboard can play too', async ({ page }) => {
  await openCat(page);
  const before = (await cat(page)).places.mouse;
  const button = page.getByRole('button', { name: 'Wind up the mouse' });
  await button.focus();
  await page.keyboard.press('Enter');
  await play(page, 0.3);
  expect(apart(before, (await cat(page)).places.mouse)).toBeGreaterThan(4);
});

test('the cat comes only when it is wanted: on his shoulder, and in its section', async ({ page }) => {
  await page.goto(PAGE);
  await animated(page);
  await page.waitForFunction(() => window.__landing?.loaded().includes('Engineer'), null, STARTS);
  // Nobody has moved or scrolled yet
  expect(await page.evaluate(() => window.__landing.loaded())).not.toContain('Cat');
  await page.mouse.click(60, 400);
  await expect(page.locator('.outfits [aria-pressed=true]')).toHaveText(TEXT.outfits.cat);
  await page.waitForFunction(() => window.__landing.loaded().includes('Cat'), null, STARTS);
  for (const [time, there] of [[0, true], [0.5, false], [3, false], [5.36, true], [6.25, true], [8, false], [12.4, false]] as const) {
    await at(page, time);
    const names = await page.evaluate(() => window.__landing.visible());
    expect(names.includes('cat'), `at ${time}`).toBe(there);
  }
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('his hand rests on the cat, and nothing moves by itself', async ({ page }) => {
    await openCat(page);
    const before = await cat(page);
    expect(before).toMatchObject({ yarn: 'still', stroking: 1 });
    await page.getByRole('button', { name: 'Swing the feather' }).press('Enter');
    await play(page, 1);
    const after = await cat(page);
    expect(after.yarn).toBe('still');
    for (const toy of ['feather', 'mouse', 'yarn'] as const) {
      expect(apart(before.places[toy], after.places[toy])).toBeLessThan(0.5);
    }
  });
});
