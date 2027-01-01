// The ending. Follows spikes/paint-morph/tests/endlinks.mjs of the prototype.
import { expect, test, type Page } from '@playwright/test';
import { ENDING, timelineEnd } from '../../src/landing/config/timeline';
import { PAGE as TEXT, POSTS, STOPS } from '../content';
import { animated, at, open, PAGE, scrollTo, STARTS } from './hooks';

const LINKS = TEXT.links.contact;
const WIDE = { width: 960, height: 600 };
const PHONE = { width: 390, height: 844 };
const TOUCH_SIZE = 44;
/** In the last scene, as a share of the width. */
const HE_STANDS = 0.41;
const TRIP = 12.4;
const contact = (page: Page) => page.locator('#contact');
const tags = (page: Page) => contact(page).getByRole('navigation', { name: 'Contact' }).getByRole('link');
const stamps = (page: Page) => page.locator('.link-stamp');
const card = (page: Page) => contact(page).locator('.card');
const raised = (page: Page) =>
  page.evaluate(() => window.__landing.inspect('Contact')!.raised as number);
const currentPart = (page: Page) =>
  page.getByRole('navigation', { name: 'Sections' }).locator('[aria-current=true]');

/** For each link, whether a click in its middle would reach it, and its size. */
const reachable = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((links) =>
    links.map((link) => {
      const { x, y, width, height } = link.getBoundingClientRect();
      const top = document.elementFromPoint(x + width / 2, y + height / 2);
      return { onTop: top?.closest('a') === link, size: Math.min(width, height) };
    })
  );
/** Follows no link, only remembers where the last one would have gone. */
const catchLinks = (page: Page) =>
  page.evaluate(() => {
    addEventListener('click', (event) => {
      const link = (event.target as Element).closest('a');
      if (!link) return;
      if (!event.defaultPrevented) (window as any).went = link.getAttribute('href');
      event.preventDefault();
    });
  });
const went = (page: Page) => page.evaluate(() => (window as any).went as string | undefined);

test.describe('on a wide screen', () => {
  test.use({ viewport: WIDE });

  test('the picture of the newest post waits for its section', async ({ page }) => {
    test.skip(!POSTS.length, 'there is no post');
    await page.goto(PAGE);
    await animated(page);
    const picture = card(page).locator('img');
    test.skip((await picture.count()) === 0, 'it has no picture');
    await expect(picture).toBeHidden();
    await page.waitForFunction(() => window.__landing, null, STARTS);
    await page.evaluate(() => window.__landing.loadAll());
    await expect(picture).toHaveJSProperty('complete', true, STARTS);
    await expect(picture).not.toHaveCSS('display', 'none');
  });

  test('the tags on his suitcase are the links, close enough to press', async ({ page }) => {
    await open(page);
    await expect(tags(page)).toHaveText(LINKS.map(({ label }) => label));
    await at(page, TRIP);
    for (const { onTop } of await reachable(page, '#contact nav a')) expect(onTop, 'during the trip').toBe(false);

    await scrollTo(page, ENDING.links);
    await expect(contact(page)).toHaveClass(/reachable/, STARTS);
    await at(page, ENDING.links);
    for (const [i, { onTop, size }] of (await reachable(page, '#contact nav a')).entries()) {
      expect(onTop, LINKS[i].label).toBe(true);
      expect(size).toBeGreaterThanOrEqual(80);
      await expect(tags(page).nth(i)).toHaveAttribute('href', LINKS[i].href);
    }
    await expect(stamps(page).first()).toBeHidden();
    await catchLinks(page);
    await tags(page).nth(1).click(STARTS);
    expect(await went(page)).toBe(LINKS[1].href);
  });

  test('then he waves, next to the cat, the suitcase and the newest post', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.__landing.pinQuality('low'));
    await at(page, ENDING.links);
    expect(await raised(page)).toBe(0);
    if (POSTS.length) await expect(card(page)).toHaveCSS('opacity', '0');
    await at(page, 15.8);
    await page.evaluate((to) => window.__landing.play(2, to), ENDING.goodbye);
    await expect.poll(() => raised(page), STARTS).toBeGreaterThan(0.5);
    const seen = await page.evaluate(() => window.__landing.visible());
    for (const name of ['cat', 'case']) expect(seen).toContain(name);
    if (POSTS.length) {
      await expect(card(page)).toHaveCSS('opacity', '1', STARTS);
      await expect(card(page)).toHaveAttribute('href', `/blog/${POSTS[0].id}`);
      await expect(card(page)).toContainText(POSTS[0].title);
      await expect(card(page)).toBeInViewport({ ratio: 0.99 });
    }
    await page.evaluate(() => window.__landing.play(4));
    expect(await raised(page), 'once').toBe(0);

    await at(page, ENDING.goodbye);
    await page.mouse.click(WIDE.width * HE_STANDS, WIDE.height / 2);
    await page.evaluate(() => window.__landing.play(1));
    expect(await raised(page), 'and again after a click on him').toBeGreaterThan(0.5);
  });

  test('a tag that is too small to press brings it closer first', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 500 });
    await open(page);
    await scrollTo(page, ENDING.goodbye);
    await catchLinks(page);
    const [first] = await reachable(page, '#contact nav a');
    expect(first.size).toBeLessThan(TOUCH_SIZE);
    await tags(page).first().click(STARTS);
    await page.waitForFunction((t) => Math.abs(window.__landing.time() - t) < 0.05, ENDING.links, STARTS);
    expect(await went(page)).toBeUndefined();
  });

  test('the keyboard reaches every link and the post, and the page goes along', async ({ page }) => {
    await open(page);
    await at(page, TRIP);
    await tags(page).first().focus();
    await expect(currentPart(page)).toHaveText(TEXT.menu.contact, STARTS);
    for (let i = 1; i < LINKS.length; i++) {
      await page.keyboard.press('Tab');
      await expect(tags(page).nth(i)).toBeFocused();
    }
    await expect(contact(page)).toHaveClass(/reachable/, STARTS);
    const outline = await tags(page).last().evaluate((link) => getComputedStyle(link).outlineStyle);
    expect(outline).toBe('solid');
    test.skip(!POSTS.length, 'there is no post');
    await page.keyboard.press('Tab');
    await expect(card(page)).toBeFocused();
    await expect(card(page)).toHaveCSS('opacity', '1', STARTS);
  });

  test('turning the screen stays in the same part, both ways', async ({ page }) => {
    test.slow();
    await open(page);
    const time = () => page.evaluate(() => window.__landing.time());
    for (const from of [TRIP, ENDING.links, ENDING.goodbye]) {
      await page.setViewportSize(WIDE);
      await scrollTo(page, from);
      const part = (await currentPart(page).textContent())!;
      await page.setViewportSize(PHONE);
      await expect.poll(time, STARTS).toBeLessThanOrEqual(timelineEnd(true));
      await page.waitForTimeout(300);
      await expect(currentPart(page), `${from} turned`).toHaveText(part);
      await page.setViewportSize(WIDE);
      await page.waitForTimeout(300);
      await expect(currentPart(page), `${from} and back`).toHaveText(part);
    }
  });
});

for (const [name, viewport] of [['phone', PHONE], ['small phone', { width: 375, height: 667 }]] as const) {
  test.describe(`on a ${name}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('the links are stamps on the last page of the passport', async ({ page }) => {
      test.slow();
      await open(page);
      await page.evaluate(() => window.__landing.pinQuality('low'));
      await at(page, TRIP);
      for (const { onTop } of await reachable(page, '.link-stamp')) expect(onTop, 'during the trip').toBe(false);
      await expect(tags(page).first(), 'each link is there once').toBeHidden();

      await scrollTo(page, ENDING.links);
      await expect
        .poll(async () => (await reachable(page, '.link-stamp')).filter(({ onTop }) => onTop).length, STARTS)
        .toBe(LINKS.length);
      await page.waitForFunction(
        () => !document.querySelector('.has-passport')!.getAnimations({ subtree: true }).length, null, STARTS
      );
      for (const [i, { size }] of (await reachable(page, '.link-stamp')).entries()) {
        const stamp = page.getByRole('link', { name: LINKS[i].label, exact: true });
        await expect(stamp).toHaveAttribute('href', LINKS[i].href);
        expect(size, LINKS[i].label).toBeGreaterThanOrEqual(TOUCH_SIZE);
      }
      const book = (await page.locator('.book').boundingBox())!;
      for (const box of await stamps(page).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON()))) {
        expect(box.top).toBeGreaterThan(book.y - 6);
        expect(box.bottom).toBeLessThan(book.y + book.height + 6);
      }
      if (POSTS.length) {
        await expect(card(page)).toHaveCSS('opacity', '1', STARTS);
        expect((await card(page).boundingBox())!.y, 'clear of the passport').toBeGreaterThan(book.y + book.height - 8);
      }

      await catchLinks(page);
      await stamps(page).nth(1).tap(STARTS);
      expect(await went(page)).toBe(LINKS[1].href);
      await expect(page.locator('dialog.diary'), 'not the travel diary').toBeHidden();

      await scrollTo(page, 13.5);
      await expect(page.locator('.has-passport')).not.toHaveClass(/hello/);
      await expect(page.locator('.stops li.on')).toHaveAttribute('data-stop', STOPS.at(-1)!.id);
    });
  });
}

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, viewport: WIDE });

  test('has a still of the tags and one of the goodbye', async ({ page }) => {
    await open(page);
    await at(page, ENDING.links);
    for (const { onTop } of await reachable(page, '#contact nav a')) expect(onTop).toBe(true);
    await at(page, ENDING.goodbye);
    expect(await raised(page), 'his hand stays up').toBe(1);
  });
});

test('if it cannot be loaded, the links are a plain list', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await page.route(/\/contact[^/]*\.js/, (route) => route.abort());
  await open(page);
  await at(page, ENDING.goodbye);
  await expect(contact(page)).not.toHaveClass(/is-live/);
  for (const [i, { label }] of LINKS.entries()) {
    await expect(tags(page).nth(i)).toHaveText(label);
    await expect(tags(page).nth(i)).toBeInViewport();
  }
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('there are the links and the list of posts, without the card', async ({ page }) => {
    await page.goto(`${PAGE}#contact`);
    await expect(contact(page).getByRole('heading', { name: TEXT.headlines.contact })).toHaveCount(1);
    for (const [i] of LINKS.entries()) await expect(tags(page).nth(i)).toBeVisible();
    await expect(card(page)).toBeHidden();
    await expect(stamps(page)).toHaveCount(0);
  });
});
