// The menu on the right edge. Follows spikes/paint-morph/tests/nav.mjs of the prototype.
import { expect, test, type Page } from '@playwright/test';
import { PAGE as TEXT } from '../content';
import { lowestContrast } from './contrast';
import { at, open, PAGE, scrollTo, STARTS } from './hooks';

const NAMES = Object.values(TEXT.menu);
const [TOP, ENGINEER, CAT, PAINTER, TRAVELLER, CONTACT] = [0, 1, 2, 3, 4, 5];
/** One place in each part. */
const PLACES = [0.1, 3.4, 6.3, 9.1, 12.1, 16.2];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
/** An open row is at least this big, so a finger hits it. */
const TOUCH_SIZE = 44;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Sections' });
const link = (page: Page, index: number) => menu(page).getByRole('link', { name: NAMES[index] });
const current = (page: Page) => menu(page).locator('[aria-current=true]');
const still = (page: Page) =>
  page.waitForFunction(() => window.__landing.menuStill(), null, STARTS);
/** The fade to light or dark text is over. On a slow machine it starts a frame or two late. */
const coloursSettle = (page: Page) =>
  menu(page).evaluate(async (nav) => {
    const frame = () => new Promise(requestAnimationFrame);
    await frame();
    await frame();
    await Promise.all(nav.getAnimations({ subtree: true }).map(({ finished }) => finished));
  });
const progress = (page: Page) =>
  menu(page)
    .locator('i')
    .evaluateAll((bars) => bars.map((bar) => Number(bar.style.getPropertyValue('--done'))));
const middle = async (page: Page, index: number) => {
  const { x, y, width, height } = (await link(page, index).boundingBox())!;
  return { x: x + width / 2, y: y + height / 2, width, height };
};
const isOpen = (page: Page, open = true) =>
  open
    ? expect(menu(page)).toHaveClass(/\bopen\b/, STARTS)
    : expect(menu(page)).not.toHaveClass(/\bopen\b/, STARTS);

test.describe('the menu', () => {
  test.use({ viewport: { width: 640, height: 400 } });

  test('it shows how far along the page is', async ({ page }) => {
    await open(page);
    for (const [index, place] of PLACES.entries()) {
      await scrollTo(page, place);
      await expect(current(page)).toHaveText(NAMES[index], STARTS);
      const bars = await progress(page);
      expect(bars.slice(0, index), 'parts before it are full').toEqual(Array(index).fill(1));
      expect(bars[index], 'this part is under way').toBeGreaterThan(0);
      expect(bars[index]).toBeLessThan(1);
      expect(bars.slice(index + 1), 'parts after it are empty').toEqual(Array(CONTACT - index).fill(0));
    }
  });

  test('the mouse opens it, a click goes there, and it rests again', async ({ page }) => {
    await open(page);
    const { x, y } = await middle(page, CAT);
    await page.mouse.move(x, y);
    await isOpen(page);
    await still(page);
    await expect(link(page, CAT).locator('span')).toHaveCSS('opacity', '1');
    const row = await middle(page, CAT);
    await page.mouse.click(row.x, row.y);
    await expect(current(page)).toHaveText(NAMES[CAT], STARTS);
    await expect(page).toHaveURL(/#cat$/);
    await page.mouse.move(200, 200);
    await isOpen(page, false);
    await still(page);
    await page.goBack();
    await expect(current(page), 'and Back returns').toHaveText(NAMES[TOP], STARTS);
  });

  test('the keyboard opens it, goes along and closes it', async ({ page }) => {
    await open(page);
    await link(page, TOP).focus();
    await page.keyboard.press('Tab');
    await isOpen(page);
    await expect(link(page, ENGINEER)).toBeFocused();
    await page.keyboard.press('Escape');
    await isOpen(page, false);
    await link(page, TRAVELLER).focus();
    await page.keyboard.press('Enter');
    await expect(current(page)).toHaveText(NAMES[TRAVELLER], STARTS);
    await expect(page.locator('#traveller')).toBeFocused();
    await isOpen(page, false);
    await expect(current(page), 'the focus does not take the page back').toHaveText(NAMES[TRAVELLER]);
  });

  test('reduced motion: no springs', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const { x, y } = await middle(page, CAT);
    // Its width over the next frames: closed, then open, and nothing between
    await page.evaluate(() => {
      const glass = document.querySelector<HTMLElement>('.menu .glass')!;
      const widths = ((window as any).widths = [] as number[]);
      new MutationObserver(() => widths.push(glass.offsetWidth)).observe(glass, { attributes: true });
    });
    await page.mouse.move(x, y);
    await still(page);
    await isOpen(page);
    expect(new Set(await page.evaluate(() => (window as any).widths as number[])).size).toBe(1);
  });

  test('its names can be read over every section', async ({ page }, info) => {
    test.slow();
    await page.setViewportSize({ width: 960, height: 600 });
    await open(page);
    const { x, y } = await middle(page, CAT);
    await page.mouse.move(x, y);
    await isOpen(page);
    const found: string[] = [];
    let worst = 21;
    for (const [index, place] of PLACES.entries()) {
      await scrollTo(page, place);
      await expect(current(page)).toHaveText(NAMES[index], STARTS);
      await still(page);
      await coloursSettle(page);
      const lowest = await lowestContrast(page, menu(page).locator('span'));
      found.push(`${NAMES[index]} ${lowest.toFixed(1)}`);
      worst = Math.min(worst, lowest);
    }
    info.annotations.push({ type: 'lowest contrast', description: found.join(', ') });
    expect(worst, found.join(', ')).toBeGreaterThanOrEqual(4.5);
  });

  test('the low quality level has a solid one', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    await expect(menu(page)).toHaveClass(/\bsolid\b/, STARTS);
    await expect(menu(page).locator('.back')).toHaveCSS('backdrop-filter', 'none');
    await page.evaluate(() => window.__landing.pinQuality('high'));
    await expect(menu(page)).not.toHaveClass(/\bsolid\b/, STARTS);
  });
});

test.describe('the menu on a phone', () => {
  test.use(PHONE);

  test('the first tap opens it, the second goes', async ({ page }) => {
    await open(page);
    await at(page, PLACES[TRAVELLER]);
    const before = await page.evaluate(() => scrollY);
    const closed = await middle(page, PAINTER);
    await page.touchscreen.tap(closed.x, closed.y);
    await isOpen(page);
    await still(page);
    expect(await page.evaluate(() => scrollY), 'it only opened').toBe(before);
    const row = await middle(page, ENGINEER);
    expect(row.width).toBeGreaterThanOrEqual(TOUCH_SIZE);
    expect(row.height).toBeGreaterThanOrEqual(TOUCH_SIZE);
    await page.touchscreen.tap(row.x, row.y);
    await expect(current(page)).toHaveText(NAMES[ENGINEER], STARTS);
    await isOpen(page, false);
  });

  test('pressing, sliding and letting go chooses', async ({ page }) => {
    await open(page);
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }]
      });
    const start = await middle(page, ENGINEER);
    await touch('touchStart', start.x, start.y);
    await isOpen(page);
    await still(page);
    const end = await middle(page, PAINTER);
    for (let i = 1; i <= 6; i++) await touch('touchMove', start.x, start.y + ((end.y - start.y) * i) / 6);
    await touch('touchEnd');
    await expect(current(page)).toHaveText(NAMES[PAINTER], STARTS);
    await isOpen(page, false);
  });
});

test.describe('the menu without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('its links work, and pointing or the keyboard opens it', async ({ page }) => {
    await page.goto(PAGE);
    for (const [index, id] of ['top', 'engineer', 'cat', 'painter', 'traveller'].entries()) {
      await expect(link(page, index)).toHaveAttribute('href', `#${id}`);
    }
    const name = link(page, PAINTER).locator('span');
    await expect(name).toHaveCSS('opacity', '0');
    await link(page, PAINTER).focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(name).toHaveCSS('opacity', '1');
    await page.keyboard.press('Enter');
    await expect(page.locator('#painter')).toBeInViewport({ ratio: 0.5 });
  });
});
