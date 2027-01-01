import { expect, test } from '@playwright/test';
import { PAGE as TEXT } from '../content';

test('the home page loads without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const response = await page.goto('/');

  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1, name: TEXT.name })).toBeVisible();
  expect(errors).toEqual([]);
});

test('search engines and link previews get what they need', async ({ page, request }) => {
  await page.goto('/');
  const meta = (name: string) =>
    page.locator(`meta[name="${name}"], meta[property="${name}"]`).getAttribute('content');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(TEXT.title);
  await expect(page.locator('meta[name=robots]')).toHaveCount(0);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://jasonhong.me/');
  expect(await meta('og:url')).toBe('https://jasonhong.me/');
  for (const name of ['og:title', 'twitter:title']) expect(await meta(name)).toBe(TEXT.title);
  for (const name of ['description', 'og:description', 'twitter:description']) {
    expect(await meta(name)).toBe(TEXT.description);
  }
  expect([await meta('og:image:width'), await meta('og:image:height')]).toEqual(['1200', '630']);
  const image = (await meta('og:image'))!;
  expect(await meta('twitter:image')).toBe(image);
  expect(image).toMatch(/^https:\/\/jasonhong\.me\//);
  const answer = await request.get(new URL(image).pathname);
  expect(answer.headers()['content-type']).toBe('image/jpeg');

  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  const addresses = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  expect(addresses).toContain('https://jasonhong.me/');
  expect(addresses).toContain('https://jasonhong.me/about/');
  expect(addresses.filter((address) => /landing|diary/.test(address))).toEqual([]);
  expect((await request.get('/landing-preview')).status()).toBe(404);
});

// The landing page specs depend on this. If it fails, fix the browser flags first.
test('the test browser can draw WebGL', async ({ page }) => {
  await page.goto('/');
  const hasWebGL = await page.evaluate(
    () => document.createElement('canvas').getContext('webgl2') !== null
  );
  expect(hasWebGL).toBe(true);
});
