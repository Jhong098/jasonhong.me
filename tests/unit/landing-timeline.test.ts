import { describe, expect, test } from 'vitest';
import { cameraAt } from '../../src/landing/camera-path';
import {
  afterTurning,
  CAMERA_PATH,
  CONTACT,
  ENDING,
  goodbyeTime,
  menuBounds,
  PACE,
  PANELS,
  restPoints,
  SECTION_START,
  stopTime,
  stretches,
  timelineEnd,
  TRIGGERS,
  TRIP_END
} from '../../src/landing/config/timeline';
import { createScroll } from '../../src/landing/scroll';
import { createStory } from '../../src/landing/story';
// Recorded from the prototype, so the port can be checked against it number by number.
import poc from './fixtures/poc.json';

/** The prototype has five jobs and six stops. */
const POC = { jobs: 5, stops: 6 };
const { toScroll, toTimeline, goalFor, length: PAGE_LENGTH } = createScroll(POC, false);
const END = timelineEnd(false);
const LAYOUTS = [['wide', false], ['tall', true]] as const;

const advance = (story: ReturnType<typeof createStory>, time: number, tall = false) =>
  story.advance({ time, goal: time, dt: 0, snap: true, calm: false, tall });

describe('scroll', () => {
  test('matches the prototype', () => {
    // The fixture was recorded before the prototype had its ending
    expect(TRIP_END).toBe(poc.end);
    expect(toScroll(TRIP_END)).toBeCloseTo(poc.pageLength, 5);
    expect(PAGE_LENGTH).toBeCloseTo(poc.pageLength + 17.1 - 13.85, 5);
    expect(createScroll(POC, true).length).toBeCloseTo(poc.pageLength + 15.75 - 13.85, 5);
    // The prototype has one still for the whole trip; here every stop has its own
    expect(restPoints(POC, false).slice(0, 4)).toEqual(poc.rest.slice(0, 4));
    for (const [time, screens] of poc.scroll) expect(toScroll(time)).toBeCloseTo(screens, 5);
  });

  test('there and back is the same place', () => {
    for (let time = 0; time <= END; time += 0.01) {
      expect(toTimeline(toScroll(time))).toBeCloseTo(time, 9);
    }
  });

  test('stays on the timeline past both ends', () => {
    expect(goalFor(-1, false)).toBe(0);
    expect(goalFor(PAGE_LENGTH + 2, false)).toBe(END);
  });

  test.each(LAYOUTS)('reduced motion only stops at rest points, %s', (_, tall) => {
    const scroll = createScroll(POC, tall);
    const stops = new Set<number>();
    for (let screens = 0; screens <= scroll.length; screens += 0.05) stops.add(scroll.goalFor(screens, true));
    expect([...stops]).toEqual([...restPoints(POC, tall)]);
  });

  test.each([[1, 1], [2, 0], [3, 2], [9, 6], [6, 11], [14, 20]])(
    'works with %i jobs and %i stops',
    (jobs, stops) => {
      const counts = { jobs, stops };
      const scroll = createScroll(counts, false);
      let before = -1;
      for (let time = 0; time <= END; time += 0.01) {
        const screens = scroll.toScroll(time);
        expect(screens).toBeGreaterThan(before);
        expect(scroll.toTimeline(screens)).toBeCloseTo(time, 9);
        before = screens;
      }
      const times = Array.from({ length: stops }, (_, i) => stopTime(i, stops));
      expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
      expect(times.every((time) => time < TRIP_END)).toBe(true);
    }
  );

  test('each job and each stop makes the page longer by the same amount', () => {
    const length = (jobs: number, stops: number) => createScroll({ jobs, stops }, false).length;
    expect(length(7, 6) - length(6, 6)).toBeCloseTo(PACE.perJob, 5);
    expect(length(9, 6) - length(8, 6)).toBeCloseTo(PACE.perJob, 5);
    expect(length(6, 7) - length(6, 6)).toBeCloseTo(length(6, 12) - length(6, 11), 5);
  });

  test('stretches are in order and apart', () => {
    const edges = stretches(POC).flatMap(({ from, to }) => [from, to]);
    expect(edges).toEqual([...edges].sort((a, b) => a - b));
  });
});

describe('camera path', () => {
  test('matches the prototype', () => {
    for (const [time, ...expected] of poc.cameraKeys) {
      const { orbit, view, lookY, cameraY, x, slide } = cameraAt(time);
      // The prototype's sixth value, a lock on his head, is 0 everywhere and was not ported.
      [orbit, view, lookY, cameraY, x, 0, slide].forEach((value, i) =>
        expect(value, `value ${i} at ${time}`).toBeCloseTo(expected[i], 4)
      );
    }
  });

  test('keys are in order and end with the timeline', () => {
    for (const [name, tall] of LAYOUTS) {
      const at = CAMERA_PATH[name].map((key) => key.at);
      expect(at).toEqual([...at].sort((a, b) => a - b));
      expect(at.at(-1)).toBe(timelineEnd(tall));
    }
  });

  test('the ending matches the prototype: the tags first, or straight to him on tall screens', () => {
    const close = { orbit: 0, view: 0.66, lookY: 0.5, cameraY: 0.56, x: 0.5, slide: -0.72 };
    const all = { orbit: 0, view: 2.05, lookY: 0.72, cameraY: 0.9, x: 0.5, slide: -0.34 };
    const expectAt = (time: number, tall: boolean, wanted: typeof all) => {
      const key = cameraAt(time, tall);
      for (const [name, value] of Object.entries(wanted)) {
        expect(key[name as keyof typeof all], `${name} at ${time}`).toBeCloseTo(value, 4);
      }
    };
    for (const time of [14.6, 14.95, 15.3]) expectAt(time, false, close);
    for (const time of [16.3, 17.1]) expectAt(time, false, all);
    for (const time of [14.95, 15.75]) expectAt(time, true, all);
  });
});

describe('turning the screen', () => {
  test('lands in the same part of the menu', () => {
    const partAt = (time: number, tall: boolean) =>
      menuBounds(tall).slice(0, -1).findLastIndex((from) => time >= from);
    for (const [, tall] of LAYOUTS) {
      for (let time = 0; time < timelineEnd(tall); time += 0.01) {
        const turned = afterTurning(time, !tall);
        expect(partAt(turned, !tall), `${time}`).toBe(partAt(time, tall));
        expect(turned).toBeLessThanOrEqual(timelineEnd(!tall));
      }
    }
  });

  test('keeps the goodbye, and comes back from it', () => {
    for (const time of [16.1, 16.7, 16.8]) {
      const tall = afterTurning(time, true);
      expect(goodbyeTime(tall, true)).toBeCloseTo(time, 5);
      expect(afterTurning(tall, false)).toBeCloseTo(time, 5);
    }
  });
});

describe('story', () => {
  test('matches the prototype, forwards and then back', () => {
    const story = createStory(POC.stops);
    const names = { visitor: 4, none: 4 };
    for (const [way, time, pose, outfit, backdrop, panel] of poc.story) {
      const state = advance(story, Number(time));
      expect(
        [
          state.pose,
          typeof state.outfit === 'string' ? names[state.outfit] : state.outfit,
          state.backdrop ?? -1,
          state.panel ?? -1
        ],
        `${way} at ${time}`
      ).toEqual([pose, outfit, backdrop, panel]);
    }
  });

  test('nothing flickers when the page rocks by a hair', () => {
    const story = createStory(POC.stops);
    for (let time = 0; time < END; time += 0.01) {
      const step = (at: number) =>
        story.advance({ time: at, goal: at, dt: 0.016, snap: false, calm: false, tall: false });
      const before = step(time);
      step(time - 0.005);
      const after = step(time);
      expect([after.pose, after.outfit, after.backdrop], `at ${time}`).toEqual([
        before.pose,
        before.outfit,
        before.backdrop
      ]);
    }
  });

  test('he walks while the page scrolls and then stands', () => {
    const story = createStory(POC.stops);
    const at = (time: number, goal: number) =>
      story.advance({ time, goal, dt: 0.1, snap: false, calm: false, tall: false });
    at(12, 12);
    expect(at(12.1, 12.5).pose).toBe('walk');
    expect(at(12.2, 12.5).pace).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) at(12.2 - i * 0.05, 11);
    expect(at(11.2, 11).pace).toBeLessThan(0);
    for (let i = 0; i < 4; i++) at(11.2, 11.2);
    expect(at(11.2, 11.2).pose).toBe('idle');
  });

  test.each([0, 1, 2, 3, 4] as const)('jumping to section %i shows its own text', (id) => {
    expect(advance(createStory(POC.stops), SECTION_START[id]).panel).toBe(id);
  });

  test('every section has a still for reduced motion', () => {
    for (const { from, to } of PANELS) {
      for (const [, tall] of LAYOUTS) {
        expect(restPoints(POC, tall).some((rest) => rest > from && rest < to)).toBe(true);
      }
    }
  });

  test('after the trip: back to paper, the cat is there, and he stands still', () => {
    for (const [, tall] of LAYOUTS) {
      const story = createStory(POC.stops);
      for (const time of [ENDING.links, timelineEnd(tall)]) {
        expect(advance(story, time, tall)).toMatchObject({
          backdrop: null, panel: CONTACT, cat: true, outfit: 3, passport: tall
        });
      }
      const scrolling = { dt: 0.016, snap: false, calm: false, tall };
      expect(story.advance({ ...scrolling, time: 15, goal: 15.5 }).pose).toBe('idle');
      expect(advance(story, TRIGGERS.catReturns - 0.2, tall).cat).toBe(false);
    }
  });
});
