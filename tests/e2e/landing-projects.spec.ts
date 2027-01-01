import { expect, test, type Page } from '@playwright/test';
import { jobStops } from '../../src/landing/sections/engineer/job-stops';
import { JOBS, PROJECTS } from '../content';
import { lowestContrast } from './contrast';
import { at, open, scrollTo, STARTS } from './hooks';

const TIMES = jobStops(JOBS.length);
const icon = (page: Page) => page.locator('.icons').getByRole('link', { name: 'Projects' });
const folder = (page: Page) => page.getByRole('dialog', { name: 'Projects' });
const project = (page: Page, i: number) =>
  page.getByRole('dialog', { name: PROJECTS[i].title, exact: true });
const inFolder = (page: Page, i: number) => folder(page).locator('.project-icon').nth(i);
const opened = (page: Page) => page.locator('.app.up');

/** Windows spring into place. */
const still = (page: Page) =>
  page.waitForFunction(
    () => ![...document.querySelectorAll('.app')].some((app) => app.getAnimations().length),
    null,
    STARTS
  );

async function start(page: Page, time = TIMES[0]) {
  await open(page);
  await page.evaluate(() => window.__landing.pinQuality('low'));
  await scrollTo(page, time);
  await expect(icon(page)).toBeInViewport();
}

async function openFolder(page: Page) {
  await icon(page).click(STARTS);
  await expect(folder(page)).toBeVisible(STARTS);
  await still(page);
}

test('the folder has every project, and each opens in its own window', async ({ page }) => {
  const pictures: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (PROJECTS.some(({ image }) => image && pathname.includes(image.replace('/static/', '/')))) pictures.push(pathname);
  });
  await page.setViewportSize({ width: 960, height: 600 });
  await start(page);
  await openFolder(page);
  await expect(folder(page).locator('.project-icon')).toHaveText(PROJECTS.map(({ title }) => title));
  expect(pictures, 'no picture loads before its window opens').toEqual([]);

  for (const [i, { title, description, url, github, image }] of PROJECTS.entries()) {
    await inFolder(page, i).click(STARTS);
    const window = project(page, i);
    await expect(window).toContainText(description, STARTS);
    await expect(window).toBeFocused();
    const links = [url && ['Visit', url], github && ['GitHub', github]].filter(Boolean) as string[][];
    await expect(window.getByRole('link')).toHaveCount(links.length);
    for (const [label, href] of links) {
      const link = window.getByRole('link', { name: `${label}: ${title}, opens a new tab` });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    await expect(window.locator('img')).toHaveCount(image ? 1 : 0);
    if (image) {
      await expect
        .poll(() => window.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth), STARTS)
        .toBeGreaterThan(0);
    }
    await expect(opened(page)).toHaveCount(2);
    await still(page);
    await window.getByRole('button', { name: `Close ${title}` }).click(STARTS);
    await expect(window).toBeHidden(STARTS);
    await expect(folder(page), 'the folder is next in line').toBeFocused();
  }
  expect(pictures.length).toBe(PROJECTS.filter(({ image }) => image).length);
  for (const picture of pictures) expect(picture).toMatch(/\.webp$/);
});

test('by keyboard: open, move, close, and the focus goes back', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await start(page);
  await icon(page).focus();
  await page.keyboard.press('Enter');
  await expect(folder(page)).toBeFocused(STARTS);
  await page.keyboard.press('Tab');
  await expect(folder(page).getByRole('button', { name: 'Close Projects' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(inFolder(page, 0)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(project(page, 0)).toBeFocused(STARTS);
  await still(page);
  const before = (await project(page, 0).boundingBox())!;
  await page.keyboard.press('Shift+ArrowRight');
  await still(page);
  expect((await project(page, 0).boundingBox())!.x).toBeGreaterThan(before.x + 5);
  await page.keyboard.press('Escape');
  await expect(project(page, 0), 'only the front one closes').toBeHidden(STARTS);
  await expect(folder(page)).toBeVisible();
  await expect(folder(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(folder(page)).toBeHidden(STARTS);
  await expect(icon(page)).toBeFocused();
});

test('a window follows the mouse and cannot be dragged out of reach', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await start(page);
  await openFolder(page);
  const drag = async (dx: number, dy: number) => {
    const bar = (await folder(page).locator('.filename').boundingBox())!;
    const [x, y] = [bar.x + bar.width / 2, bar.y + bar.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
    await still(page);
  };
  const first = (await folder(page).boundingBox())!;
  await drag(50, 30);
  const moved = (await folder(page).boundingBox())!;
  expect(Math.abs(moved.x - first.x - 50)).toBeLessThan(5);
  expect(Math.abs(moved.y - first.y - 30)).toBeLessThan(5);
  const screen = (await page.locator('.log').boundingBox())!;
  for (const [dx, dy] of [[900, 0], [0, 560], [-900, 0], [0, -560]]) {
    await drag(dx, dy);
    const box = (await folder(page).boundingBox())!;
    const [left, right] = [Math.max(box.x, screen.x), Math.min(box.x + box.width, screen.x + screen.width)];
    expect(right - left, `dragged ${dx}, ${dy}`).toBeGreaterThan(box.width * 0.35);
    expect(box.y).toBeGreaterThan(screen.y - 2);
    expect(box.y + 20).toBeLessThan(screen.y + screen.height);
  }
});

test('the page scrolls on over a window, which puts it away', async ({ page }) => {
  test.skip(JOBS.length < 2, 'needs two jobs');
  await page.setViewportSize({ width: 960, height: 600 });
  await start(page);
  await openFolder(page);
  const box = (await folder(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const from = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => page.evaluate(() => scrollY), STARTS).toBeGreaterThan(from);
  await scrollTo(page, TIMES[1]);
  await expect(opened(page)).toHaveCount(0, STARTS);

  // From the last job there is no next one to scroll to
  await scrollTo(page, TIMES.at(-1)!);
  await openFolder(page);
  await at(page, 6.25);
  await expect(opened(page)).toHaveCount(0, STARTS);
});

test('with ctrl it opens the Projects page in a new tab, as any link', async ({ page, context }) => {
  await start(page);
  const tab = context.waitForEvent('page');
  await icon(page).click({ modifiers: ['ControlOrMeta'], ...STARTS });
  await expect(await tab).toHaveURL(/\/projects\/?$/);
  await expect(opened(page)).toHaveCount(0);
});

for (const [name, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['small phone', { width: 375, height: 667 }],
  ['desktop', { width: 1280, height: 720 }]
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name !== 'desktop' });

    test('every project fits its window, can be read and pressed', async ({ page }, info) => {
      test.slow();
      await start(page);
      const press = (what: ReturnType<typeof icon>) =>
        name === 'desktop' ? what.click(STARTS) : what.tap(STARTS);
      await press(icon(page));
      await still(page);
      const problems = () =>
        page.evaluate(() => {
          const screen = document.querySelector('.log')!.getBoundingClientRect();
          return [...document.querySelectorAll<HTMLElement>('.app.up')].flatMap((app) => {
            const bad: string[] = [];
            const box = app.getBoundingClientRect();
            const body = app.querySelector<HTMLElement>('.body')!;
            if (
              box.left < screen.left - 1 || box.right > screen.right + 1 ||
              box.top < screen.top - 1 || box.bottom > screen.bottom + 1
            ) {
              bad.push('it is off the screen');
            }
            if (body.scrollHeight > body.clientHeight + 1) bad.push('it has to be scrolled');
            if (body.scrollWidth > body.clientWidth + 1) bad.push('it is too wide');
            return bad.map((problem) => `${app.ariaLabel}: ${problem}`);
          });
        });
      expect(await problems()).toEqual([]);
      let worst = await lowestContrast(page, page.locator('.app.front :is(.filename, .project-icon span)'));
      for (const i of PROJECTS.keys()) {
        await press(inFolder(page, i));
        await expect(project(page, i)).toBeVisible(STARTS);
        await still(page);
        expect(await problems()).toEqual([]);
        worst = Math.min(
          worst,
          await lowestContrast(page, page.locator('.app.front :is(h3, .year, p, small, a, .filename)'))
        );
        if (name !== 'desktop') {
          const sizes = await page
            .locator('.app.front .go a')
            .evaluateAll((links) => links.map((link) => (link as HTMLElement).offsetHeight));
          for (const size of sizes) expect(size).toBeGreaterThanOrEqual(40);
        }
        await press(project(page, i).getByRole('button', { name: /^Close/ }));
        await expect(project(page, i)).toBeHidden(STARTS);
      }
      info.annotations.push({ type: 'lowest contrast', description: worst.toFixed(2) });
      expect(worst).toBeGreaterThanOrEqual(4.5);
    });
  });
}

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('Projects stays a plain link', async ({ page }) => {
    await open(page);
    await at(page, 3);
    await expect(icon(page)).not.toHaveAttribute('aria-haspopup');
    await icon(page).click(STARTS);
    await expect(page).toHaveURL(/\/projects\/?$/);
  });
});
