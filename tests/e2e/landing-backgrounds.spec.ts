import { expect, test, type Page } from '@playwright/test';
import { TRIP_END, WALK, walkDistance } from '../../src/landing/config/timeline';
import trip from '../../src/landing/images/trip-layers.json' with { type: 'json' };
import { PICTURES, STOPS } from '../content';
import { at, open } from './hooks';

type Pans = [x: number, y: number][];
interface Trip {
  pans: Pans;
  place: number;
  /** Across the screen, 0 to 1; false for a stop without one */
  landmarks: (number | false)[];
}

/** The moment he passes a stop. */
const passing = (stop: number) =>
  WALK.from +
  ((WALK.firstStop + stop * WALK.stopSpacing) / walkDistance(STOPS.length)) * (TRIP_END - WALK.from);
/** In one go: between two calls the page may draw a frame of its own, a pixel further on. */
const lookAt = (page: Page, time: number, section: 'Traveller' | 'Painter') =>
  page.evaluate(
    ([t, name]) => {
      window.__landing.at(t);
      return window.__landing.inspect(name);
    },
    [time, section] as const
  );
const tripAt = async (page: Page, time: number) =>
  (await lookAt(page, time, 'Traveller')) as unknown as Trip;
const roomAt = async (page: Page, time: number) =>
  (await lookAt(page, time, 'Painter'))?.room as Pans;
const sideways = (from: Pans, to: Pans) => to.map(([x], i) => x - from[i][0]);

for (const [name, viewport, beside] of [
  ['desktop', { width: 640, height: 400 }, [0.36, 0.48]],
  ['phone', { width: 390, height: 844 }, [0.68, 0.92]]
] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test('each landmark stands beside him while its page is open', async ({ page }) => {
      await open(page);
      const times = STOPS.map((_, i) => passing(i));
      const trips: Trip[] = [];
      for (const [i, time] of times.entries()) {
        const passed = await tripAt(page, time);
        trips.push(passed);
        expect(passed.landmarks.map((place) => place !== false)).toEqual(STOPS.map(({ id }) => id in trip.tiles));
        await expect(page.locator('.stops > li.on')).toHaveAttribute('data-stop', STOPS[i].id);
        // The camera is still swinging round at the first stop
        if (i === 0 || passed.landmarks[i] === false) continue;
        expect(passed.landmarks[i], STOPS[i].id).toBeGreaterThan(beside[0]);
        expect(passed.landmarks[i], STOPS[i].id).toBeLessThan(beside[1]);
      }
      const [street, town, hills, sky] = sideways(trips[1].pans, trips.at(-1)!.pans);
      expect(street).toBeGreaterThan(1.8 * town);
      expect(town).toBeGreaterThan(2 * hills);
      expect(hills).toBeGreaterThan(3 * sky);
      expect(sky).toBeGreaterThan(0);

      const back: Pans[] = [];
      for (const time of [...times].reverse()) back.unshift((await tripAt(page, time)).pans);
      expect(back).toEqual(trips.map(({ pans }) => pans));
    });

    test('his studio parts as the camera swings round, and takes the colour of the picture', async ({ page }) => {
      await open(page);
      await page.waitForFunction(() => window.__landing.inspect('Painter')?.ready);
      const times = [7.8, 8.4, 9, 10.35, 10.6];
      const rooms: Pans[] = [];
      for (const time of times) rooms.push(await roomAt(page, time));
      for (const [from, to] of [[2, 0], [4, 2]]) {
        const [furniture, wall, outside] = sideways(rooms[from], rooms[to]);
        expect(furniture).toBeGreaterThan(wall);
        expect(wall).toBeGreaterThan(outside);
        expect(outside).toBeGreaterThan(0);
      }
      const back: Pans[] = [];
      for (const time of [...times].reverse()) back.unshift(await roomAt(page, time));
      expect(back).toEqual(rooms);

      const colours = new Set<string>();
      for (const [i] of PICTURES.entries()) {
        await at(page, 9.2);
        if (i > 0) await page.locator('.choose button').nth(i).dispatchEvent('click');
        await page.evaluate(() => window.__landing.play(3));
        colours.add(await page.evaluate(() => window.__landing.backdropColour()));
      }
      expect(colours.size).toBe(new Set(PICTURES.map(({ wall }) => wall)).size);
    });
  });
}

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, viewport: { width: 640, height: 400 } });

  test('the street rests on the stop whose page is open', async ({ page }) => {
    await open(page);
    for (const time of [12.4, 12.7]) {
      const { place } = await tripAt(page, time);
      await expect(page.locator('.stops > li.on')).toHaveAttribute('data-stop', STOPS[place].id);
    }
  });
});
