import { expect, test, type Page } from '@playwright/test';
import { jobStarts } from '../../src/landing/sections/engineer/job-starts';
import { JOBS, PAGE as PAGE_TEXT } from '../content';
import { animated, at, open, PAGE, scrollTo, STARTS } from './hooks';

const jobs = (page: Page) => page.locator('.engineer .jobs li');
/** Letters typed so far in each job. */
const typed = (page: Page) =>
  jobs(page).evaluateAll((items) =>
    items.map((item) =>
      [...item.querySelectorAll('p b')].reduce((sum, { textContent }) => sum + textContent!.length, 0)
    )
  );

test.describe('work log', () => {
  test('the open job types itself while earlier ones are done and later ones wait', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    await scrollTo(page, 2.3);
    await scrollTo(page, jobStarts(JOBS.length)[1] + 0.05);
    const [first, second, third] = await typed(page);
    const lengths = await jobs(page).evaluateAll((items) =>
      items.map((item) => item.querySelector('p:last-child')!.textContent!.length)
    );
    expect(first).toBeGreaterThan(100);
    expect(second).toBeLessThan(lengths[1]);
    expect(third).toBe(0);
    await expect(page.locator('.log')).not.toHaveClass(/busy/, STARTS);
    const [, done, waiting] = await typed(page);
    expect(done).toBeGreaterThan(100);
    expect(waiting).toBe(0);
    // Jobs that were skipped over are complete too
    await at(page, 4);
    expect((await typed(page)).slice(0, 4).every((count) => count > 50)).toBe(true);
  });

  test('a tab goes to its job, and the end lists every job', async ({ page }) => {
    await open(page);
    await scrollTo(page, 2.3);
    await page.getByRole('button', { name: `Go to ${JOBS[3].company}` }).click();
    await expect(page.locator('.jobs li.now h3')).toContainText(JOBS[3].company, STARTS);
    await at(page, 4.8);
    for (const item of await jobs(page).all()) await expect(item.locator('h3')).toBeInViewport();
    await expect(page.getByRole('link', { name: 'open projects' })).toBeInViewport();
  });

  test('the glass fades together with its text', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('medium'));
    const apart = await page.evaluate(async () => {
      const opacity = (selector: string) =>
        Number(getComputedStyle(document.querySelector(selector)!).opacity);
      const far: string[] = [];
      let seen = 0;
      for (const to of [1.95, 4.8, 6.2, 1.95]) {
        window.__landing.jump(to);
        const start = performance.now();
        while (performance.now() - start < 2500) {
          // After everything in this frame has run, so the picture is as new as the text
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
          // During a cut the picture is hidden and stands still
          if (opacity('.stage') < 1) continue;
          const text = opacity('.engineer') * opacity('.monitor');
          const glass = window.__landing.glass();
          if (text > 0.05) seen++;
          if (text > 0.05 && Math.abs(text - glass) > 0.35) far.push(`${to}: ${text} ${glass}`);
        }
      }
      return { far, seen };
    });
    expect(apart.seen).toBeGreaterThan(10);
    expect(apart.far).toEqual([]);
    expect(await page.evaluate(() => window.__landing.glass())).toBeGreaterThan(0.95);
    // Few frames here fall inside the fade, so also hold the text half way
    await page.locator('.engineer').evaluate((panel) => {
      panel.style.transition = 'none';
      panel.style.opacity = '0.5';
    });
    await at(page, 3);
    expect(await page.evaluate(() => window.__landing.glass())).toBeCloseTo(0.5, 1);
  });

  test('the lowest quality has a solid panel instead of glass', async ({ page }) => {
    await open(page);
    const log = page.locator('.log');
    await page.evaluate(() => window.__landing.pinQuality('high'));
    await at(page, 3);
    await expect(log).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await page.evaluate(() => window.__landing.pinQuality('low'));
    await at(page, 3);
    await expect(log).toHaveCSS('background-color', 'rgb(13, 26, 82)');
    expect(await page.evaluate(() => window.__landing.glass())).toBe(0);
  });

  test('a section that fails to load leaves the plain list', async ({ page }) => {
    await page.route(/engineer[^/]*\.js/, (route) => route.abort());
    const failed = page.waitForEvent('console', (m) => m.text().includes('Engineer could not be loaded'));
    await page.goto(PAGE);
    await animated(page);
    await failed;
    await page.waitForFunction(() => window.__landing, null, STARTS);
    await page.evaluate(() => window.__landing.loadAll());
    await at(page, 3);
    await expect(page.locator('.engineer .jobs')).toContainText(JOBS[0].summary);
    await expect(page.locator('.engineer .jobs')).toBeInViewport();
  });
});

test('the way in and out is smooth, the same backwards, and keeps the laptop in view', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 270 });
  await open(page);
  await page.evaluate(() => window.__landing.pinQuality('low'));
  const walk = (from: number, to: number) =>
    page.evaluate(
      ([a, b]) =>
        Array.from({ length: 101 }, (_, i) => {
          const time = a + ((b - a) * i) / 100;
          window.__landing.at(time);
          const box = document.querySelector('.monitor')!.getBoundingClientRect();
          return { time, camera: window.__landing.camera(), x: box.x + box.width / 2, y: box.y + box.height / 2 };
        }),
      [from, to]
    );
  for (const [from, to] of [[0.2, 3.1], [4.95, 6.2]]) {
    const there = await walk(from, to);
    const back = (await walk(to, from)).reverse();
    there.forEach((step, i) => {
      const [x, y, z, ...facing] = step.camera;
      expect(step.camera.every(Number.isFinite)).toBe(true);
      const [bx, by, bz] = back[i].camera;
      expect(Math.hypot(x - bx, y - by, z - bz), `backwards at ${step.time}`).toBeLessThan(0.12);
      if (i) {
        const before = there[i - 1].camera.slice(3);
        const cos = facing.reduce((sum, value, k) => sum + value * before[k], 0);
        const degrees = (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
        expect(degrees, `turn at ${step.time}`).toBeLessThan(32);
      }
      if (step.time > 1.7 && step.time < 5) {
        expect(step.x).toBeGreaterThan(0);
        expect(step.x).toBeLessThan(480);
        expect(step.y).toBeGreaterThan(0);
        expect(step.y).toBeLessThan(270);
      }
    });
  }
});

test('the camera rests at the laptop, and quick scrolling back and forth settles', async ({ page }) => {
  await open(page);
  const places: number[][] = [];
  for (const time of [3, 4.4, 5]) {
    await at(page, time);
    places.push(await page.evaluate(() => window.__landing.camera()));
  }
  for (const place of places) place.forEach((v, i) => expect(v).toBeCloseTo(places[0][i], 2));
  for (const time of [6, 4.8, 6, 4.8, 6.2]) {
    await page.evaluate((t) => window.__landing.jump(t), time);
    await page.waitForTimeout(260);
  }
  await scrollTo(page, 6.2);
  await expect(page.locator('.stage')).toHaveCSS('opacity', '1');
  await expect(page.locator('.panel.on')).toContainText(PAGE_TEXT.headlines.cat);
});

test('his laptop and headphones are only there in Engineer', async ({ page }) => {
  await open(page);
  for (const [time, there] of [[0, false], [3, true], [6.25, false], [8, false], [12.4, false]] as const) {
    await at(page, time);
    const names = await page.evaluate(() => window.__landing.visible());
    for (const name of ['laptop', 'headphones']) expect(names.includes(name), `${name} at ${time}`).toBe(there);
  }
});

for (const [name, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['small phone', { width: 360, height: 640 }],
  ['desktop', { width: 1280, height: 720 }]
] as const) {
  test(`every tab, role and year fits on a ${name}`, async ({ page }) => {
    test.slow();
    await page.setViewportSize(viewport);
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    const cut = () =>
      page.evaluate(() => {
        const bad: string[] = [];
        const list = document.querySelector('.log.list');
        const selector = list ? '.tabs button, .jobs h3, .jobs .role, .jobs .years, .links a' : '.tabs button, .now *';
        const window = document.querySelector('.log')!.getBoundingClientRect();
        for (const element of document.querySelectorAll<HTMLElement>(`.log :is(${selector})`)) {
          const box = element.getBoundingClientRect();
          if (!box.width) continue;
          const inside =
            box.left >= Math.max(0, window.left) && box.right <= Math.min(innerWidth, window.right) &&
            box.top >= window.top && box.bottom <= window.bottom;
          // The caret may stand past the end of a line, so paragraphs are not checked for this
          const cut = element.matches('button, h3, .role') && element.scrollWidth > element.clientWidth + 1;
          if (!inside || (element.clientWidth && cut)) bad.push(`${element.tagName} ${element.textContent}`);
        }
        return bad;
      });
    for (const time of [...jobStarts(JOBS.length).map((start) => start + 0.1), 4.8]) {
      await at(page, time);
      await at(page, time); // the second draw lays out what the first one changed
      await expect.poll(cut, { message: `at ${time}`, ...STARTS }).toEqual([]); // the list slides to its place
    }
  });
}

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('every job is written out and can be scrolled through', async ({ page }) => {
    await open(page);
    await at(page, 3);
    const last = jobs(page).last();
    await expect(last).toContainText(JOBS.at(-1)!.company);
    await last.locator('p').last().scrollIntoViewIfNeeded();
    await expect(last.locator('p').last()).toBeInViewport();
    await expect(page.locator('.jobs li.next')).toHaveCount(0);
    for (const count of await typed(page)) expect(count).toBeGreaterThan(50);
  });
});
