// Between the home page and the other pages, which have their own layout, themes and shortcuts.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { POSTS } from '../content';
import { animated, PAGE } from './hooks';

/** Presses a shortcut until it does something: the page needs a moment before it listens. */
const press = (page: Page, key: string, opens: Locator) =>
  expect(async () => {
    await page.keyboard.press(key);
    await expect(opens).toBeVisible({ timeout: 1000 });
  }).toPass();
const html = (page: Page) => page.locator('html');
const palette = (page: Page) => page.getByPlaceholder(/Search pages/);

/** Nothing of the other layout came along: no theme, no overlay, one canvas that draws. */
async function atHome(page: Page) {
  await expect(page).toHaveURL(PAGE);
  await animated(page);
  await expect(html(page)).not.toHaveClass(/\b(dark|light)\b/);
  await expect(page.locator('canvas.stage')).toHaveCount(1);
  await expect(page.locator('.nav-rail, [cmdk-dialog]')).toHaveCount(0);
  await expect(html(page)).toHaveCSS('background-color', 'rgb(242, 236, 224)');
}

/** And nothing of the home page is left: no canvas, no class, no locked or coloured page. */
async function atBlog(page: Page, theme: string) {
  await expect(page).toHaveURL(/\/blog/);
  await expect(html(page)).toHaveClass(new RegExp(`\\b${theme}\\b`));
  await expect(html(page)).not.toHaveClass(/animated|starting/);
  await expect(page.locator('canvas.stage')).toHaveCount(0);
  expect(await html(page).getAttribute('style')).toBeNull();
  expect(await page.evaluate(() => '__landing' in window)).toBe(false);
}

for (const theme of ['light', 'dark']) {
  test(`there and back with the ${theme} theme`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/blog');
    await page.evaluate((name) => localStorage.setItem('theme', name), theme);
    await page.reload();
    await atBlog(page, theme);
    const colour = await page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor);

    await page.locator('.nav-rail a[href="/"]').click();
    await atHome(page);
    await page.keyboard.press('Control+k');
    await expect(palette(page)).toHaveCount(0);

    const post = `/blog/${POSTS[0].id}`;
    await page.locator(`#contact a[href="${post}"]`).first().evaluate((link: HTMLElement) => link.click());
    await atBlog(page, theme);
    await expect(page.locator('body')).toHaveCSS('background-color', colour);
    await press(page, '/', palette(page));
    await page.keyboard.press('Escape');

    await page.goBack();
    await atHome(page);
    await page.goBack();
    await atBlog(page, theme);
    await page.goForward();
    await atHome(page);
    await page.goForward();
    await atBlog(page, theme);
    await expect(page.locator('body')).toHaveCSS('background-color', colour);
    expect(errors).toEqual([]);
  });
}

const ways: [string, (page: Page) => Promise<void>][] = [
  ['the path at the top', (page) => page.locator('.crumb.root').click()],
  [
    'the command palette',
    async (page) => {
      await press(page, '/', palette(page));
      await palette(page).fill('home');
      await page.keyboard.press('Enter');
    }
  ],
  [
    'the terminal',
    async (page) => {
      await press(page, 'Control+`', page.getByRole('button', { name: 'Close terminal' }));
      await page.keyboard.type('cd home');
      await page.keyboard.press('Enter');
    }
  ]
];
for (const [name, go] of ways) {
  test(`home with ${name}`, async ({ page }) => {
    await page.goto('/about');
    await go(page);
    await atHome(page);
  });
}

test('home from the 404 page, and from the menu on a phone', async ({ page }) => {
  await page.goto('/no-such-page');
  await page.getByRole('link', { name: '← home' }).click();
  await atHome(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects');
  await page.locator('.mobile-nav a[href="/"]').click();
  await atHome(page);
});
