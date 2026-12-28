import { expect, test, type Page } from '@playwright/test';
import { jobStops } from '../../src/landing/sections/engineer/job-stops';
import { JOBS, PAGE as PAGE_TEXT } from '../content';
import { lowestContrast } from './contrast';
import { animated, at, open, PAGE, scrollTo, STARTS } from './hooks';

const TIMES = jobStops(JOBS.length);
/** Big enough for a finger. */
const TOUCH_SIZE = 44;
const jobs = (page: Page) => page.locator('.engineer .jobs li');
const front = (page: Page) => page.locator('.engineer .jobs li[aria-current=true]');
/** Letters typed so far in each job. */
const typed = (page: Page) =>
  jobs(page).evaluateAll((items) =>
    items.map((item) =>
      [...item.querySelectorAll('p b')].reduce((sum, { textContent }) => sum + textContent!.length, 0)
    )
  );
/** How far each window is from its place, in window heights: more than 0 is below. */
const offsets = (page: Page) =>
  jobs(page).evaluateAll((items) =>
    (items as HTMLElement[]).map(
      (item) => new DOMMatrix(getComputedStyle(item).transform).f / item.offsetHeight
    )
  );
/** Scrolls to each place in turn and stays for some seconds. Returns `offsets` after each. */
const visit = (page: Page, places: number[], seconds: number) =>
  page.evaluate(
    ([times, length]) =>
      times.map((time) => {
        window.__landing.jump(time);
        window.__landing.play(length, time);
        return [...document.querySelectorAll<HTMLElement>('.engineer .jobs li')].map(
          (item) => new DOMMatrix(getComputedStyle(item).transform).f / item.offsetHeight
        );
      }),
    [places, seconds] as const
  );
/** This one is in place, earlier ones above it and later ones below. */
function expectInPlace(windows: number[], index: number, why = '') {
  windows.forEach((offset, i) => {
    if (i < index) expect(offset, why).toBeLessThan(-1);
    else if (i > index) expect(offset, why).toBeGreaterThan(1);
    else expect(offset, why).toBe(0);
  });
}

test.describe('the desktop on his laptop', () => {
  test('every job takes its turn, the ones before above and the ones after below', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await open(page);
    await at(page, 1.7);
    for (const offset of await offsets(page)) expect(offset, 'all below at first').toBeGreaterThan(1);
    for (const [i, time] of TIMES.entries()) {
      await at(page, time);
      expectInPlace(await offsets(page), i);
      await expect(front(page)).toContainText(JOBS[i].company);
      await expect(front(page)).toContainText(`${JOBS[i].id}.ts`);
    }
  });

  test('windows follow the scrolling both ways and settle on the nearest job', async ({ page }) => {
    test.skip(JOBS.length < 3, 'needs three jobs');
    await page.setViewportSize({ width: 480, height: 270 });
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    await at(page, TIMES[1]);
    /** Small scrolls from one job to the other. */
    const walk = async (from: number, to: number) => {
      const places = Array.from({ length: 6 }, (_, i) => from + ((to - from) * (i + 1)) / 6);
      return (await visit(page, places, 0.17)).map((windows) => windows[2]);
    };
    const there = await walk(TIMES[1], TIMES[2]);
    expect(there, 'it comes up').toEqual([...there].sort((a, b) => b - a));
    expect(there.some((offset) => offset > 0.15 && offset < 1)).toBe(true);
    await at(page, TIMES[2]);
    const back = await walk(TIMES[2], TIMES[1]);
    expect(back, 'and goes back down').toEqual([...back].sort((a, b) => a - b));

    const apart = TIMES[2] - TIMES[1];
    for (const [share, index] of [[0.42, 1], [0.6, 2]]) {
      await at(page, TIMES[1]);
      const place = TIMES[1] + apart * share;
      const [settled] = await visit(page, [place], 3);
      expectInPlace(settled, index, `stopped ${share} of the way`);
      expect(await page.evaluate(() => window.__landing.time()), 'the page stays where it is').toBeCloseTo(place, 1);
    }
  });

  test('a job types itself once it is in place; earlier ones are done', async ({ page }) => {
    test.skip(JOBS.length < 3, 'needs three jobs');
    await page.setViewportSize({ width: 480, height: 270 });
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    const lengths = JOBS.map(({ summary }) => summary.length);
    // Not `at`, which also finishes the text
    await visit(page, [TIMES[1]], 1.5);
    const [first, second, third] = await typed(page);
    expect(first).toBe(lengths[0]);
    expect(second).toBeGreaterThan(0);
    expect(second).toBeLessThan(lengths[1]);
    expect(third).toBe(0);
    await expect(jobs(page).nth(1), 'screen readers have the whole text').toContainText(JOBS[1].summary.slice(-20));
    await visit(page, [TIMES[1]], lengths[1] / 50);
    expect((await typed(page))[1]).toBe(lengths[1]);
    await expect(page.locator('.log')).not.toHaveClass(/busy/, STARTS);
  });

  test('nothing blinks outside Engineer', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 270 });
    await open(page);
    const blinks = () =>
      page.locator('.log').evaluate((log) => log.getAnimations({ subtree: true }).length);
    await at(page, TIMES[0]);
    await expect.poll(blinks, STARTS).toBeGreaterThan(0);
    for (const time of [0, 6.25, 9.4]) {
      await at(page, time);
      await expect.poll(blinks, STARTS).toBe(0);
    }
  });

  test('the list jumps to a job, with the mouse and the keyboard, and shows the place', async ({ page }) => {
    test.skip(JOBS.length < 3, 'needs three jobs');
    await open(page);
    await scrollTo(page, TIMES[1]);
    const list = page.getByRole('group', { name: 'Jobs' });
    const button = (i: number) => list.getByRole('button', { name: `Show ${JOBS[i].company}` });
    await expect(list.getByRole('button')).toHaveCount(JOBS.length);
    await button(2).click(STARTS);
    await expect(front(page)).toContainText(JOBS[2].company, STARTS);
    await expect.poll(async () => (await offsets(page))[2], STARTS).toBe(0);
    await expect(list.locator('[aria-current=true]')).toHaveCount(1);
    await expect(button(2)).toHaveAttribute('aria-current', 'true');
    await button(0).focus();
    await page.keyboard.press('Enter');
    await expect(front(page)).toContainText(JOBS[0].company, STARTS);
  });

  test('its text is in our own fonts, on every device', async ({ page }) => {
    await open(page);
    await at(page, TIMES[0]);
    await page.evaluate(() => document.fonts.ready);
    const client = await page.context().newCDPSession(page);
    await client.send('DOM.enable');
    await client.send('CSS.enable');
    const { root } = await client.send('DOM.getDocument');
    const fontsOf = async (selector: string) => {
      const { nodeIds } = await client.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
      const used = new Set<string>();
      for (const nodeId of nodeIds) {
        const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
        for (const { familyName, isCustomFont } of fonts) used.add(`${familyName}, ${isCustomFont ? 'ours' : 'theirs'}`);
      }
      return [...used];
    };
    const ui = await fontsOf(
      '.log :is(h3, .role, .years, .filename), .index b, .index span, .icons span, .menubar span'
    );
    expect(ui).toHaveLength(1);
    expect(ui[0]).toMatch(/^Inter.*ours$/);
    const text = await fontsOf('.log .jobs p span u, .log .jobs p span b');
    expect(text).toHaveLength(1);
    expect(text[0]).toMatch(/^JetBrains Mono.*ours$/);
  });

  test('Projects and Resume are on the desktop', async ({ page }) => {
    await open(page);
    await at(page, TIMES[0]);
    for (const { label, href } of PAGE_TEXT.links.work) {
      const icon = page.locator('.icons').getByRole('link', { name: label });
      await expect(icon).toHaveAttribute('href', href);
      await expect(icon).toBeInViewport();
    }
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
  test(`every window, the list and the icons fit and can be read on a ${name}`, async ({ page }, info) => {
    test.slow();
    await page.setViewportSize(viewport);
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    /** Everything measured on the laptop's own screen, before it is laid over the lid. */
    const problems = () =>
      page.evaluate(() => {
        const screen = document.querySelector<HTMLElement>('.log')!;
        const bad: string[] = [];
        const boxOf = (element: HTMLElement) => {
          let [x, y] = [0, 0];
          for (let e: HTMLElement | null = element; e && e !== screen; e = e.offsetParent as HTMLElement) {
            x += e.offsetLeft;
            y += e.offsetTop;
          }
          return { left: x, top: y, right: x + element.offsetWidth, bottom: y + element.offsetHeight };
        };
        const middle = boxOf(screen.querySelector('.front')!);
        const shown = [...screen.querySelectorAll<HTMLElement>('.index, .icons a')];
        for (const element of shown) {
          const what = element.matches('.index') ? 'the list' : element.textContent;
          const box = boxOf(element);
          const over =
            middle.left < box.right && box.left < middle.right && middle.top < box.bottom && box.top < middle.bottom;
          if (over) bad.push(`the window covers ${what}`);
          if (box.left < 0 || box.top < 0 || box.right > screen.clientWidth || box.bottom > screen.clientHeight) {
            bad.push(`${what} is outside`);
          }
        }
        for (const item of screen.querySelectorAll('.window')) {
          const body = item.querySelector<HTMLElement>('.body')!;
          const title = item.querySelector<HTMLElement>('.titlebar')!;
          if (body.querySelector('h3')!.offsetTop < title.offsetTop + title.offsetHeight) {
            bad.push(`under the title bar: ${body.textContent}`);
          }
          if (body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1) {
            bad.push(`cut off: ${body.textContent}`);
          }
        }
        const list = screen.querySelector('.index')!.getBoundingClientRect();
        const current = screen.querySelector('.index [aria-current]')!.getBoundingClientRect();
        // Half a pixel for the way it is laid over the lid
        if (
          current.left < list.left - 0.5 || current.right > list.right + 0.5 ||
          current.top < list.top - 0.5 || current.bottom > list.bottom + 0.5
        ) {
          bad.push('the current job is out of view in the list');
        }
        return bad;
      });
    let worst = 21;
    for (const [i, time] of TIMES.entries()) {
      await at(page, time);
      await at(page, time); // the second draw lays out what the first one changed
      expect(await problems(), `job ${i + 1}`).toEqual([]);
      await expect(front(page).locator('h3')).toBeInViewport({ ratio: 0.99 });
      const texts = page.locator(
        '.front :is(h3, .role, .years, p span, .filename), .index [aria-current] :is(b, span), .icons span, .menubar span'
      );
      worst = Math.min(worst, await lowestContrast(page, texts));
    }
    info.annotations.push({ type: 'lowest contrast', description: worst.toFixed(2) });
    expect(worst).toBeGreaterThanOrEqual(4.5);
    if (viewport.width < viewport.height) {
      const sizes = await page
        .locator('.index button')
        .evaluateAll((buttons) => buttons.map((b) => Math.min((b as HTMLElement).offsetWidth, (b as HTMLElement).offsetHeight)));
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(TOUCH_SIZE);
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
    expect(await typed(page)).toEqual(JOBS.map(({ summary }) => summary.length));
  });
});
