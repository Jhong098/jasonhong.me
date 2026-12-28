import { expect, test } from '@playwright/test';
import { JOBS } from '../../src/landing/content/jobs';
import { CONTACT_LINKS, NAV_LINKS } from '../../src/landing/content/links';
import { STOPS, stopLink } from '../../src/landing/content/trips';

const PAGE = '/landing-preview';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every job, stop and link can be read', async ({ page }) => {
    await page.goto(PAGE);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jason Hong');
    const jobs = page.locator('.jobs li');
    await expect(jobs).toHaveCount(JOBS.length);
    for (const [i, job] of JOBS.entries()) {
      await expect(jobs.nth(i)).toBeVisible();
      await expect(jobs.nth(i)).toContainText(job.summary);
    }
    for (const stop of STOPS) {
      await expect(page.getByRole('link', { name: `Read about ${stop.city}` })).toHaveAttribute(
        'href',
        stopLink(stop)
      );
    }
    for (const [name, links] of [['Pages', NAV_LINKS], ['Contact', CONTACT_LINKS]] as const) {
      for (const { label, href } of links) {
        const link = page.getByRole('navigation', { name }).getByRole('link', { name: label });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', href);
      }
    }
  });

  test('the undecided gallery leaves no trace', async ({ page }) => {
    await page.goto(PAGE);
    const painter = page.getByRole('region', { name: 'I paint and draw.' });
    await expect(painter).toBeVisible();
    await expect(painter).toHaveText('I paint and draw.');
    await expect(painter.locator('img')).toHaveCount(0);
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
