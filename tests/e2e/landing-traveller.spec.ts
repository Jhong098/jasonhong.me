import { expect, test, type Page } from '@playwright/test';
import { stopTime } from '../../src/landing/config/timeline';
import { DIARY_PATH } from '../../src/landing/diary/photos';
import { STOPS } from '../content';
import { animated, at, open, PAGE, STARTS } from './hooks';

test.use({ viewport: { width: 640, height: 400 } });

const passing = (index: number) => stopTime(index, STOPS.length);
const nameOf = (file: string) => file.split('/').at(-1)!.split('.')[0];
/** A stop in the middle of the trip that has a diary, and the last one. */
const READ = STOPS.findIndex(({ post, day }, i) => i > 0 && post && day);
const LAST = STOPS.findLastIndex(({ post, day }) => post && day);
const diary = (page: Page) => page.locator('dialog.diary');
const opened = (page: Page) => expect(diary(page)).toHaveClass(/full/, STARTS);
const closed = (page: Page) => expect(diary(page)).toBeHidden(STARTS);
const place = (page: Page) => page.locator('.diary-bar [aria-current=true]');
const shownPage = (page: Page) =>
  page.evaluate(() => window.__landing.inspect('Traveller')?.page as number);

async function turnTo(page: Page, index: number) {
  await at(page, passing(index));
  // Nothing can be clicked where it seems to be while the book still moves in
  await page.waitForFunction(
    () => !document.querySelector('.has-passport')!.getAnimations({ subtree: true }).length, null, STARTS
  );
}
/** Clicks the middle of something, like a visitor: what lies on top gets the click. */
async function clickOn(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('the passport opens at the page of each stop, and closes on the way back', async ({ page }) => {
  await open(page);
  for (const [i, { city, photos }] of STOPS.entries()) {
    await at(page, passing(i));
    expect(await shownPage(page)).toBe(i);
    const stamp = page.locator('.leaf.open .front');
    await expect(stamp.locator('b')).toHaveText(String(i + 1));
    await expect(stamp).toContainText(city.toUpperCase());
    await expect(page.locator('.leaf.turned').last().locator('figure')).toHaveCount(photos.length);
  }
  await at(page, 11);
  await expect(page.locator('.leaf.turned')).toHaveCount(0);
  await expect(page.locator('.open-cover')).toBeVisible();
});

test('the large photos wait until the diary looks like it will be opened', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/diary/photos/') && !request.url().endsWith('/480.webp')) asked.push(request.url());
  });
  await open(page);
  for (const i of STOPS.keys()) await turnTo(page, i);
  await expect(diary(page).locator('img').first()).toBeAttached();
  await page.waitForTimeout(300);
  expect(asked, 'on the way past every stop').toEqual([]);
  await turnTo(page, READ);
  const book = (await page.locator('.leaf.open').first().boundingBox())!;
  await page.mouse.move(book.x + book.width / 2, book.y + book.height / 2);
  await expect.poll(() => asked.length, STARTS).toBeGreaterThan(0);
});

test('a photo opens the diary at that photo, and closing returns to the same stop', async ({ page }) => {
  await open(page);
  await turnTo(page, READ);
  const { id, city, photos } = STOPS[READ];
  await clickOn(page, '.leaf.turned:nth-last-child(1 of .turned) figure:last-child');
  await opened(page);
  expect(new URL(page.url()).hash).toBe(`#diary-${id}`);
  await expect(place(page)).toHaveText(city);
  const box = (await diary(page).locator(`img[data-photo="${nameOf(photos.at(-1)!.file)}"]`).boundingBox())!;
  expect(box.y).toBeGreaterThan(40);
  expect(box.y).toBeLessThan(120);

  await page.keyboard.press('Escape');
  await closed(page);
  expect(new URL(page.url()).hash).toBe('');
  expect(await shownPage(page)).toBe(READ);
});

test('the diary does not move while its photos load', async ({ page }) => {
  const { promise: loading, resolve: load } = Promise.withResolvers<void>();
  await page.route('**/diary/photos/**', (route) => loading.then(() => route.continue()));
  await open(page);
  await turnTo(page, LAST);
  await clickOn(page, '.leaf.open .front');
  await opened(page);
  const heights = () =>
    diary(page).locator('.part').evaluateAll((parts) => parts.map((part) => Math.round(part.getBoundingClientRect().height)));
  const before = await heights();
  load();
  await diary(page).locator('img').evaluateAll((images) =>
    Promise.all(images.map((image) => {
      (image as HTMLImageElement).loading = 'eager';
      return (image as HTMLImageElement).decode();
    }))
  );
  expect(await heights()).toEqual(before);
});

test('the stamp opens the day, Back closes, and the passport follows the reader', async ({ page }) => {
  await open(page);
  await turnTo(page, READ);
  await clickOn(page, '.leaf.open .front');
  await opened(page);
  const day = diary(page).locator(`[data-day="${STOPS[READ].day}"]`);
  expect((await day.boundingBox())!.y).toBeLessThan(120);

  await page.locator('.diary-bar button', { hasText: STOPS[LAST].city }).click();
  await expect(place(page)).toHaveText(STOPS[LAST].city);
  await page.goBack();
  await closed(page);
  await expect.poll(() => shownPage(page), STARTS).toBe(LAST);
});

test('the link works from the keyboard, and gets the focus back', async ({ page }) => {
  await open(page);
  await turnTo(page, READ);
  const link = page.locator('.stops > li.on a');
  await link.focus();
  await page.keyboard.press('Enter');
  await opened(page);
  await diary(page).getByRole('button', { name: 'Close' }).click();
  await closed(page);
  await expect(link).toBeFocused();
});

test('an address opens the diary at a stop', async ({ page }) => {
  const { id, city } = STOPS[LAST];
  await page.goto(`${PAGE}#diary-${id}`);
  await animated(page);
  await opened(page);
  await expect(place(page)).toHaveText(city);
});

test('without the diary page the link leads to the blog post', async ({ page }) => {
  await page.route('**/diary/*', (route) => route.abort());
  await open(page);
  await turnTo(page, READ);
  await page.locator('.stops > li.on a').click();
  await page.waitForURL(`**/blog/${STOPS[READ].post}**`, STARTS);
});

test('he puts on his travel gear and pulls the suitcase only while the page moves', async ({ page }) => {
  await open(page);
  await at(page, 9);
  expect(await page.evaluate(() => window.__landing.visible())).not.toContain('cap');
  await at(page, passing(READ));
  const seen = await page.evaluate(() => window.__landing.visible());
  for (const part of ['cap', 'cam', 'case', 'wheel0']) expect(seen).toContain(part);
  const luggage = () => page.evaluate(() => window.__landing.inspect('Luggage'));
  expect(await luggage()).toMatchObject({ suitcase: true, tucked: 1, leaning: 0 });

  await page.evaluate((time) => window.__landing.jump(time), passing(READ) + 0.4);
  await expect.poll(async () => (await luggage())?.leaning, STARTS).toBeGreaterThan(0.3);
  await expect.poll(async () => (await luggage())?.leaning, STARTS).toBeLessThan(0.05);
});

test('on the first screen one click puts on the travel gear, without the suitcase', async ({ page }) => {
  await open(page);
  await page.locator('.outfits button').last().click();
  await expect.poll(() => page.evaluate(() => window.__landing.inspect('Luggage')?.tucked), STARTS).toBe(1);
  expect(await page.evaluate(() => window.__landing.inspect('Luggage')?.suitcase)).toBe(false);
});

const posts = [...new Set(STOPS.flatMap(({ post }) => post ?? []))];
for (const post of posts) {
  test(`the diary holds all of ${post}`, async ({ page }) => {
    await page.goto(`/blog/${post}`);
    const missing = await page.evaluate(async (address) => {
      const made = document.createElement('div');
      made.innerHTML = await (await fetch(address)).text();
      const plain = (node: Element) => node.textContent!.replace(/\s+/g, ' ').trim();
      const text = plain(made);
      const written = document.querySelector('.prose-content')!;
      // The list of links to its own headings is replaced by the row of buttons
      for (const list of written.querySelectorAll('ul')) {
        if ([...list.children].every((item) => item.firstElementChild?.matches('a[href^="#"]'))) {
          list.previousElementSibling?.remove();
          list.remove();
        }
      }
      const name = (src: string) => decodeURI(src).match(/[^/]+\.(jpe?g|png|webp)/i)?.[0];
      const photos = new Set([...made.querySelectorAll('img')].map((image) => name(image.getAttribute('src')!)));
      const broken = [];
      for (const image of made.querySelectorAll('img')) {
        const answer = await fetch(image.srcset.split(' ')[0]);
        if (!answer.ok) broken.push(image.srcset);
      }
      return {
        blocks: written.querySelectorAll('p, li').length,
        text: [...written.querySelectorAll('p, li')]
          .map((block) => {
            const alone = block.cloneNode(true) as Element;
            for (const list of alone.querySelectorAll('ul, ol')) list.remove();
            return plain(alone);
          })
          .filter((block) => !text.includes(block)),
        photos: [...written.querySelectorAll('img')]
          .map((image) => name(image.getAttribute('src')!))
          .filter((photo) => !photos.has(photo)),
        broken
      };
    }, `${DIARY_PATH}/${post}/`);
    expect(missing).toEqual({ blocks: expect.any(Number), text: [], photos: [], broken: [] });
    expect(missing.blocks).toBeGreaterThan(10);
  });
}
