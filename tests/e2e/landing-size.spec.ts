import { brotliCompressSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

// Budgets from the production plan. Text counts as it is sent live, compressed with Brotli.
const KB = 1000;
const FIRST_SCREEN = 200 * KB;
const PHONE_PHOTOS = 450 * KB;
const COMPRESSED = ['document', 'stylesheet', 'script'];

interface Loaded {
  path: string;
  type: string;
  bytes: number;
}

/** Records every response from now on. Call the result to get the list. */
function record(page: Page) {
  const pending: Promise<Loaded>[] = [];
  page.on('response', (response) => {
    const type = response.request().resourceType();
    pending.push(
      response.body().then((body) => ({
        path: new URL(response.url()).pathname,
        type,
        bytes: COMPRESSED.includes(type) ? brotliCompressSync(body).length : body.length
      }))
    );
  });
  return () => Promise.all(pending);
}
const total = (files: Loaded[]) => files.reduce((sum, { bytes }) => sum + bytes, 0);
const list = (files: Loaded[]) => files.map(({ path, bytes }) => `${bytes} ${path}`).join('\n');

// Without WebGL the page stays as it is, so this measures what everyone gets first. JavaScript
// stays on because browsers ignore loading="lazy" without it.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
});

for (const [name, viewport, deviceScaleFactor] of [
  ['desktop', { width: 1440, height: 900 }, 1],
  ['phone', { width: 390, height: 844 }, 3]
] as const) {
  test.describe(name, () => {
    test.use({ viewport, deviceScaleFactor });

    test('the first screen is small', async ({ page }, info) => {
      const loaded = record(page);
      await page.goto('/landing-preview', { waitUntil: 'networkidle' });
      const files = await loaded();
      info.annotations.push({ type: 'bytes', description: String(total(files)) });
      expect(files.some(({ path }) => path.includes('avatar-'))).toBe(true);
      expect(total(files), list(files)).toBeLessThan(FIRST_SCREEN);
    });
  });
}

test.describe('phone, scrolled to the end', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });

  test('photos are small', async ({ page }) => {
    const loaded = record(page);
    await page.goto('/landing-preview');
    for (const photo of await page.locator('.photos img').all()) await photo.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    const photos = (await loaded()).filter((f) => f.type === 'image' && !f.path.includes('avatar-'));
    test.info().annotations.push({ type: 'bytes', description: String(total(photos)) });
    expect(photos).toHaveLength(12);
    expect(total(photos), list(photos)).toBeLessThan(PHONE_PHOTOS);
  });
});
