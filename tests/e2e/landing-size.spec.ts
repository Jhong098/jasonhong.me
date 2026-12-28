import { brotliCompressSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { PICTURES, STOPS } from '../content';
import './hooks';

// Budgets from the production plan. Text counts as it is sent live, compressed with Brotli.
const KB = 1000;
const FIRST_SCREEN = 200 * KB;
const PHONE_PHOTOS = 450 * KB;
const PHONE_PAINTINGS = 300 * KB;
const FIRST_SCRIPT = 160 * KB;
const LIVE_AVATAR = 1700 * KB;
const WHOLE_PAGE = 2100 * KB;
/** Vercel compresses these, WebAssembly included. Images, fonts and models are sent as they are. */
const COMPRESSED = /\.(js|css|wasm)$|^\/landing-preview$/;

interface Loaded {
  path: string;
  type: string;
  bytes: number;
}

/** Records every response from now on. Call the result to get the list. */
function record(page: Page) {
  const pending: Promise<Loaded>[] = [];
  page.on('response', (response) => {
    if (!response.url().startsWith('http')) return; // the Draco worker is made in the page
    const type = response.request().resourceType();
    const path = new URL(response.url()).pathname;
    pending.push(
      response.body().then((body) => ({
        path,
        type,
        bytes: COMPRESSED.test(path) ? brotliCompressSync(body).length : body.length
      }))
    );
  });
  return () => Promise.all(pending);
}
const total = (files: Loaded[]) => files.reduce((sum, { bytes }) => sum + bytes, 0);
const list = (files: Loaded[]) => files.map(({ path, bytes }) => `${bytes} ${path}`).join('\n');

test('the 3D page is within its budgets', async ({ page }, info) => {
  const loaded = record(page);
  await page.goto('/landing-preview');
  await expect(page.locator('html')).toHaveClass(/animated/, { timeout: 30_000 });
  await page.waitForFunction(() => window.__landing?.loaded().includes('Engineer'), null, {
    timeout: 30_000
  });
  const everything = await loaded();
  // The sections load after the avatar is live. Everything asked for before that counts as first.
  const later = await page.evaluate(() => {
    const [live] = performance.getEntriesByName('landing-live');
    return performance
      .getEntriesByType('resource')
      .filter(({ startTime }) => startTime > live.startTime)
      .map(({ name }) => new URL(name).pathname);
  });
  const files = everything.filter(({ path }) => !later.includes(path));
  const sections = everything.filter(({ path }) => later.includes(path) && path.endsWith('.js'));
  const script = files.filter(({ path }) => /\.(js|wasm)$/.test(path));
  const js = total(files.filter(({ path }) => path.endsWith('.js')));
  info.annotations.push(
    { type: 'script bytes', description: String(js) },
    { type: 'script and decoder bytes', description: String(total(script)) },
    { type: 'script loaded later', description: list(sections) },
    { type: 'bytes until the avatar is live', description: String(total(files)) }
  );
  expect(files.some(({ path }) => path.endsWith('.glb'))).toBe(true);
  expect(sections.length, 'sections load after the avatar').toBeGreaterThan(0);
  expect(js, list(script)).toBeLessThan(FIRST_SCRIPT);
  expect(total(files), list(files)).toBeLessThan(LIVE_AVATAR);

  for (const photo of await page.locator('.photos img').all()) {
    await photo.evaluate((img: HTMLImageElement) => {
      img.loading = 'eager';
      return img.decode();
    });
  }
  const all = await loaded();
  info.annotations.push({ type: 'whole page bytes', description: String(total(all)) });
  expect(total(all), list(all)).toBeLessThan(WHOLE_PAGE);

  // The rest comes once the visitor does something
  await page.evaluate(() => window.__landing.loadAll());
  await page.waitForFunction(() => window.__landing.inspect('Painter')?.ready); // its pictures load last
  const rest = (await loaded()).slice(all.length);
  info.annotations.push(
    { type: 'loaded on demand', description: list(rest) },
    { type: 'everything', description: String(total(all) + total(rest)) }
  );
});

test.describe('without WebGL', () => {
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
    for (const photo of await page.locator('.pictures img, .photos img').all()) await photo.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    const images = (await loaded()).filter((f) => f.type === 'image' && !f.path.includes('avatar-'));
    const paintings = images.slice(0, PICTURES.length); // they come first on the page
    const photos = images.slice(PICTURES.length);
    test.info().annotations.push({ type: 'bytes', description: `${total(paintings)} paintings, ${total(photos)} trips` });
    expect(photos).toHaveLength(STOPS.flatMap((stop) => stop.photos).length);
    expect(total(photos), list(photos)).toBeLessThan(PHONE_PHOTOS);
    expect(total(paintings), list(paintings)).toBeLessThan(PHONE_PAINTINGS);
  });
});
});
