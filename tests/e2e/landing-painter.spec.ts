import { expect, test, type Page } from '@playwright/test';
import { PICTURES } from '../content';
import { animated, at, open, PAGE, scrollTo, STARTS } from './hooks';

const AT_EASEL = 9.2;
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Painter {
  current: number;
  ready: boolean;
  painted: number;
  finished: number;
  shows: number[];
  headSize: number;
  boxes: Box[];
}
const painter = (page: Page) =>
  page.evaluate(() => window.__landing.inspect('Painter')) as unknown as Promise<Painter>;
const play = (page: Page, seconds: number) =>
  page.evaluate((s) => window.__landing.play(s), seconds);
const choice = (page: Page, i: number) =>
  page.locator('.choose').getByRole('button', { name: PICTURES[i].name });

/** Stands at the easel with every picture loaded. `pause`: nothing moves except through `play`. */
async function openEasel(page: Page, viewport = { width: 480, height: 300 }) {
  await page.setViewportSize(viewport);
  await open(page);
  await page.evaluate(() => window.__landing.pinQuality('low'));
  await page.waitForFunction(() => window.__landing.inspect('Painter')?.ready, null, STARTS);
  await at(page, AT_EASEL);
}
/** Moves the pointer to a place on the big canvas, in shares of it. */
async function point(page: Page, x: number, y: number) {
  const { boxes, current } = await painter(page);
  const box = boxes[current];
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
}

test('he starts the picture off, and the pointer paints on', async ({ page }) => {
  await openEasel(page);
  await play(page, 2.6);
  const { painted: begun } = await painter(page);
  expect(begun).toBeGreaterThan(0.03);
  expect(begun).toBeLessThan(0.5);
  await play(page, 1.5);
  expect((await painter(page)).painted, 'he stops and leaves the rest').toBeCloseTo(begun, 1);
  for (let x = 0.2; x <= 0.85; x += 0.13) {
    await point(page, x, 0.6);
    await play(page, 0.15);
  }
  expect((await painter(page)).painted).toBeGreaterThan(begun + 0.03);
  await expect(page.locator('html')).toHaveCSS('cursor', 'none');
  await page.mouse.move(5, 5);
  await play(page, 0.1);
  await expect(page.locator('html')).toHaveCSS('cursor', 'auto');
});

test('painting most of it completes it, and then it opens at full size', async ({ page }) => {
  test.slow();
  await openEasel(page);
  const finish = page.locator('.finish');
  await expect(finish).toHaveText('Finish it');
  await expect(finish, 'out of sight').toHaveCSS('clip-path', 'inset(50%)');
  expect((await painter(page)).headSize, 'his head is not in the way').toBeLessThan(0.01);
  for (let row = 0; row < 7; row++) {
    for (let column = 0; column <= 3; column++) {
      const x = 0.05 + column * 0.3;
      await point(page, row % 2 ? 1 - x : x, 0.06 + row * 0.14);
      await play(page, 0.2);
    }
  }
  await play(page, 3);
  expect((await painter(page)).finished).toBe(1);
  await expect(finish).toHaveText('Start over');
  await expect(finish).toHaveCSS('clip-path', 'none');

  await point(page, 0.5, 0.5);
  await page.mouse.down();
  await page.mouse.up();
  const viewer = page.getByRole('dialog', { name: 'Artwork' });
  await expect(viewer.getByRole('img', { name: PICTURES[0].alt })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(viewer.getByRole('img', { name: PICTURES[1].alt })).toBeVisible();
  await expect(viewer).toContainText(`2 of ${PICTURES.length}`);
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();

  await finish.click();
  await page.mouse.move(5, 5);
  await play(page, 0.1);
  expect(await painter(page)).toMatchObject({ painted: 0, finished: 0 });
});

test('a small easel rises when pointed at, swaps pictures, and each keeps its paint', async ({ page }) => {
  await openEasel(page);
  await play(page, 2.6);
  const before = await painter(page);
  await choice(page, 1).hover();
  await play(page, 1);
  const raised = await painter(page);
  expect(raised.boxes[1].y).toBeLessThan(before.boxes[1].y - 15);
  expect(raised.shows, 'only what was painted has colours').toEqual(PICTURES.map(() => 0));
  await choice(page, 1).click();
  await page.mouse.move(5, 5);
  await play(page, 0.8);
  expect((await painter(page)).current).toBe(1);
  await expect(choice(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await choice(page, 0).focus();
  await page.keyboard.press('Enter');
  await play(page, 0.8);
  const back = await painter(page);
  expect(back.current).toBe(0);
  expect(back.painted).toBeCloseTo(before.painted, 2);
  // The keyboard goes on to the next button, which finishes the picture
  const finish = page.locator('.finish');
  await expect(finish).toBeFocused();
  await expect(finish, 'in sight for the keyboard').toHaveCSS('clip-path', 'none');
  await page.keyboard.press('Enter');
  await play(page, 3);
  expect((await painter(page)).finished).toBe(1);
});

test('the keyboard passes through to the trip', async ({ page }) => {
  await openEasel(page);
  await page.locator('.painter button').first().focus();
  const inside = await page.locator('.painter button').count();
  await expect(async () => {
    for (let i = 0; i <= inside; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement!.closest('.panel')?.id)).toBe('traveller');
  }).toPass(STARTS);
  await page.waitForFunction(() => window.__landing.time() > 10.95, null, STARTS);
});

test('the easel comes only when the page gets near it', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 300 });
  await page.goto(PAGE);
  await animated(page);
  await page.waitForFunction(() => window.__landing?.loaded().includes('Engineer'), null, STARTS);
  expect(await page.evaluate(() => window.__landing.loaded())).not.toContain('Painter');
  await scrollTo(page, 4.5);
  await page.waitForFunction(() => window.__landing.loaded().includes('Painter'), null, STARTS);
});

test('the way in and out is smooth and the same backwards', async ({ page }) => {
  test.slow();
  await openEasel(page, { width: 320, height: 200 });
  const { turn, move, back } = await page.evaluate(() => {
    const { render } = window.__landing;
    render(false);
    const cameraAt = (time: number) => {
      window.__landing.at(time);
      return window.__landing.camera();
    };
    const way: number[][] = [];
    for (let i = 0; i <= 200; i++) way.push(cameraAt(7.3 + i * 0.02));
    let [turn, move, back] = [0, 0, 0];
    way.slice(1).forEach((now, i) => {
      const before = way[i];
      const dot = now[3] * before[3] + now[4] * before[4] + now[5] * before[5];
      turn = Math.max(turn, (Math.acos(Math.min(1, dot)) * 180) / Math.PI);
      move = Math.max(move, Math.hypot(now[0] - before[0], now[1] - before[1], now[2] - before[2]));
    });
    for (let i = 196; i >= 0; i -= 7) {
      const again = cameraAt(7.3 + i * 0.02);
      back = Math.max(back, Math.hypot(...again.map((value, k) => value - way[i][k])));
    }
    render(true);
    return { turn, move, back };
  });
  expect(turn, 'degrees between two steps').toBeLessThan(16);
  expect(move, 'metres between two steps').toBeLessThan(0.8);
  expect(back).toBeLessThan(0.02);
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('swiping on the canvas paints; anywhere else it scrolls', async ({ page }) => {
    test.slow();
    await openEasel(page, { width: 390, height: 844 });
    await scrollTo(page, AT_EASEL);
    await play(page, 2.6);
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (x: number, y: number, dx: number, dy: number) => {
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', share = 0) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * share, y: y + dy * share }]
        });
      await touch('touchStart');
      for (let i = 1; i <= 8; i++) {
        await touch('touchMove', i / 8);
        await play(page, 0.1);
      }
      await touch('touchEnd');
    };
    const scrolled = () => page.evaluate(() => scrollY);
    const { boxes: [canvas, , last] } = await painter(page);
    for (const [name, x, y, dx, dy] of [
      ['sideways', 0.08, 0.6, 0.8, 0],
      ['up', 0.25, 0.9, 0, -0.7],
      ['down', 0.8, 0.15, 0, 0.7]
    ] as const) {
      const before = { painted: (await painter(page)).painted, y: await scrolled() };
      await swipe(canvas.x + canvas.width * x, canvas.y + canvas.height * y, canvas.width * dx, canvas.height * dy);
      expect((await painter(page)).painted, name).toBeGreaterThan(before.painted + 0.03);
      expect(Math.abs((await scrolled()) - before.y), `${name} leaves the page alone`).toBeLessThan(4);
    }
    await page.touchscreen.tap(last.x + last.width / 2, last.y + last.height / 2);
    await play(page, 0.8);
    expect((await painter(page)).current).toBe(2);
    const before = await scrolled();
    await swipe(330, canvas.y + canvas.height + 70, 0, -300);
    await expect.poll(scrolled, STARTS).toBeGreaterThan(before + 100);
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the pictures are finished, and there is nothing to paint', async ({ page }) => {
    await openEasel(page);
    const before = await painter(page);
    expect(before).toMatchObject({ current: 0, painted: 0, finished: 1 });
    expect(before.shows).toEqual(PICTURES.map(() => 1));
    await expect(page.locator('.finish')).toHaveCount(0);
    await point(page, 0.5, 0.5);
    await play(page, 2);
    expect(await painter(page)).toEqual(before);
    await choice(page, 1).click();
    await play(page, 0.05);
    expect(await painter(page)).toMatchObject({ current: 1, finished: 1 });
    await point(page, 0.5, 0.5);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByRole('dialog', { name: 'Artwork' }).getByRole('img', { name: PICTURES[1].alt })).toBeVisible();
  });
});
