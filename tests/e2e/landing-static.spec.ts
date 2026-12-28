import { expect, test } from '@playwright/test';
import { JOBS, PAGE as TEXT, PICTURES, STOPS } from '../content';

const PAGE = '/landing-preview';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every job, stop and link can be read', async ({ page }) => {
    await page.goto(PAGE);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TEXT.name);
    const jobs = page.locator('.jobs li');
    await expect(jobs).toHaveCount(JOBS.length);
    for (const [i, job] of JOBS.entries()) {
      await expect(jobs.nth(i)).toBeVisible();
      await expect(jobs.nth(i)).toContainText(job.summary);
    }
    const stops = page.locator('.stops > li');
    await expect(stops).toHaveCount(STOPS.length);
    for (const [i, { city, photos, post }] of STOPS.entries()) {
      const stop = stops.nth(i);
      await expect(stop.getByRole('heading')).toHaveText(city);
      for (const { alt } of photos) await expect(stop.getByAltText(alt, { exact: true })).toBeVisible();
      await expect(stop.getByRole('link')).toHaveCount(post ? 1 : 0);
    }
    for (const [name, links] of [['Pages', TEXT.links.top], ['Contact', TEXT.links.contact]] as const) {
      for (const { label, href } of links) {
        const link = page.getByRole('navigation', { name }).getByRole('link', { name: label });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', href);
      }
    }
  });

  test('sections and cities are headings for screen readers only', async ({ page }) => {
    await page.goto(PAGE);
    const names = [...Object.values(TEXT.headlines), ...STOPS.map(({ city }) => city)];
    for (const name of names) {
      const heading = page.getByRole('heading', { name, exact: true }); // found in the accessibility tree
      await expect(heading).toHaveCount(1);
      await expect(heading).toHaveCSS('clip-path', 'inset(50%)');
      expect((await heading.boundingBox())!.height).toBeLessThanOrEqual(1);
    }
  });

  test('every trip link opens a post at a heading that exists', async ({ page }) => {
    await page.goto(PAGE);
    const links = await page
      .locator('.stops a')
      .evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
    for (const link of links) {
      await page.goto(link);
      const { hash } = new URL(link);
      if (hash) await expect(page.locator(`[id="${decodeURIComponent(hash.slice(1))}"]`)).toHaveCount(1);
      else await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('every picture is shown with its text', async ({ page }) => {
    await page.goto(PAGE);
    const painter = page.getByRole('region', { name: TEXT.headlines.painter });
    await expect(painter.getByRole('listitem')).toHaveCount(PICTURES.length);
    for (const { alt, kind } of PICTURES) {
      await expect(painter.getByRole('img', { name: alt, exact: true })).toBeVisible();
      await expect(painter.getByText(`${alt}. ${kind}.`)).toBeVisible();
    }
  });
});

test('nothing comes from another host', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!) && /^https?:/.test(request.url()))
      outside.push(request.url());
  });
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  expect(outside).toEqual([]);
});

test('the real fonts load', async ({ page }) => {
  await page.goto(PAGE);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  for (const name of ['Cabinet Grotesk', 'Switzer', 'Noto Sans TC', 'JetBrains Mono']) {
    expect(loaded.some((family) => family.includes(name)), `${name} in ${loaded}`).toBe(true);
  }
});

test('the preview is hidden from search engines and has a social image', async ({ page, request }) => {
  await page.goto(PAGE);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://jasonhong.me/');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect((await request.get(new URL(image!).pathname)).headers()['content-type']).toBe('image/jpeg');
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  expect(sitemap).toContain('/about');
  expect(sitemap).not.toContain('landing');
});

for (const width of [360, 390, 768, 1280]) {
  test(`nothing is wider than a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
