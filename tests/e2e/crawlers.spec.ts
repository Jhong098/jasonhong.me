import { expect, test } from '@playwright/test';

test('robots.txt lets everyone in and names a sitemap that exists', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  const lines = (await robots.text()).trim().split('\n');
  expect(lines.filter((line) => /^Disallow/i.test(line))).toEqual([]);
  const sitemap = lines.find((line) => line.startsWith('Sitemap: '))!.slice('Sitemap: '.length);
  expect(new URL(sitemap).origin).toBe('https://jasonhong.me');
  const index = await request.get(new URL(sitemap).pathname);
  expect(index.ok()).toBe(true);
  const [, pages] = /<loc>(.*?)<\/loc>/.exec(await index.text())!;
  const listed = [...(await (await request.get(new URL(pages).pathname)).text()).matchAll(/<loc>(.*?)<\/loc>/g)];
  expect(listed.length).toBeGreaterThan(0);
  for (const [, page] of listed) {
    expect((await request.get(new URL(page).pathname)).ok(), page).toBe(true);
  }
  expect((await request.get('/sitemap.xml')).status(), 'the old one').toBe(404);
});
