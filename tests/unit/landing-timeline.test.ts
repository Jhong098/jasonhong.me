import { describe, expect, test } from 'vitest';
import { cameraAt } from '../../src/landing/camera-path';
import { CAMERA_PATH, PANELS, REST_POINTS, SECTION_START, TIMELINE_END } from '../../src/landing/config/timeline';
import { goalFor, PAGE_LENGTH, toScroll, toTimeline } from '../../src/landing/scroll';
import { createStory } from '../../src/landing/story';
// Recorded from the prototype, so the port can be checked against it number by number.
import poc from './fixtures/poc.json';

const advance = (story: ReturnType<typeof createStory>, time: number) =>
  story.advance({ time, goal: time, dt: 0, snap: true, calm: false });

describe('scroll', () => {
  test('matches the prototype', () => {
    expect(TIMELINE_END).toBe(poc.end);
    expect(PAGE_LENGTH).toBeCloseTo(poc.pageLength, 5);
    expect(REST_POINTS).toEqual(poc.rest);
    for (const [time, screens] of poc.scroll) expect(toScroll(time)).toBeCloseTo(screens, 5);
  });

  test('there and back is the same place', () => {
    for (let time = 0; time <= TIMELINE_END; time += 0.01) {
      expect(toTimeline(toScroll(time))).toBeCloseTo(time, 9);
    }
  });

  test('stays on the timeline past both ends', () => {
    expect(goalFor(-1, false)).toBe(0);
    expect(goalFor(PAGE_LENGTH + 2, false)).toBe(TIMELINE_END);
  });

  test('reduced motion only stops at rest points', () => {
    const stops = new Set<number>();
    for (let screens = 0; screens <= PAGE_LENGTH; screens += 0.05) stops.add(goalFor(screens, true));
    expect([...stops]).toEqual([...REST_POINTS]);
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
    const at = CAMERA_PATH.map((key) => key.at);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at.at(-1)).toBe(TIMELINE_END);
  });
});

describe('story', () => {
  test('matches the prototype, forwards and then back', () => {
    const story = createStory();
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
    const story = createStory();
    for (let time = 0; time < TIMELINE_END; time += 0.01) {
      const step = (at: number) =>
        story.advance({ time: at, goal: at, dt: 0.016, snap: false, calm: false });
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
    const story = createStory();
    const at = (time: number, goal: number) =>
      story.advance({ time, goal, dt: 0.1, snap: false, calm: false });
    at(12, 12);
    expect(at(12.1, 12.5).pose).toBe('walk');
    expect(at(12.2, 12.5).pace).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) at(12.2 - i * 0.05, 11);
    expect(at(11.2, 11).pace).toBeLessThan(0);
    for (let i = 0; i < 4; i++) at(11.2, 11.2);
    expect(at(11.2, 11.2).pose).toBe('idle');
  });

  test.each([0, 1, 2, 3] as const)('jumping to section %i shows its own text', (id) => {
    expect(advance(createStory(), SECTION_START[id]).panel).toBe(id);
  });

  test('every section has a still for reduced motion', () => {
    for (const { from, to } of PANELS) {
      expect(REST_POINTS.some((rest) => rest > from && rest < to)).toBe(true);
    }
  });
});
