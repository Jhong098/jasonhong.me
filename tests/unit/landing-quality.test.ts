import { describe, expect, test } from 'vitest';
import {
  bytesPerPixel, createQualityWatch, pixelRatio, QUALITY, QUALITY_ORDER, type QualityName
} from '../../src/landing/quality';

const LIMIT = 120_000_000;
const SCREENS = [
  [390, 844, 3], [1024, 1366, 2], [1440, 900, 2], [2560, 1440, 1], [3840, 2160, 2], [5120, 2880, 2]
];

describe('graphics memory', () => {
  test('stays under the limit on every screen', () => {
    for (const quality of Object.values(QUALITY)) {
      for (const [width, height, pixels] of SCREENS) {
        const ratio = pixelRatio(quality, width, height, pixels);
        const bytes = width * height * ratio ** 2 * bytesPerPixel(quality.samples);
        expect(bytes, `${quality.name} ${width}x${height}`).toBeLessThanOrEqual(LIMIT + 1);
        expect(ratio).toBeLessThanOrEqual(pixels);
      }
    }
  });

  test('each level takes less than the one before', () => {
    const bytes = QUALITY_ORDER.map(
      (name) => pixelRatio(QUALITY[name], 1440, 900, 2) ** 2 * bytesPerPixel(QUALITY[name].samples)
    );
    expect(bytes[0]).toBeGreaterThan(bytes[1]);
    expect(bytes[1]).toBeGreaterThan(bytes[2]);
  });
});

describe('quality watch', () => {
  /** Runs for `seconds` on a device that needs `cost(level)` milliseconds a frame. */
  function run(cost: (level: QualityName) => number, seconds: number) {
    const changes: QualityName[] = [];
    let level: QualityName = 'high';
    const watch = createQualityWatch(level, (name) => changes.push((level = name)));
    for (let time = 0; time < seconds * 1000; time += cost(level)) watch.frame(cost(level));
    return changes;
  }

  test('leaves a fast device alone', () => {
    expect(run(() => 16.7, 30)).toEqual([]);
  });

  test('steps down only as far as needed', () => {
    expect(run((level) => ({ high: 40, medium: 16, low: 8 })[level], 30)).toEqual(['medium']);
    expect(run((level) => ({ high: 90, medium: 40, low: 16 })[level], 30)).toEqual(['medium', 'low']);
  });

  test('goes back when lower quality does not help, and stays there', () => {
    expect(run(() => 33.3, 60)).toEqual(['medium', 'low', 'high']);
  });

  test('ignores a single long pause', () => {
    const changes: QualityName[] = [];
    const watch = createQualityWatch('high', (name) => changes.push(name));
    for (let i = 0; i < 600; i++) watch.frame(i === 200 ? 1500 : 16.7);
    expect(changes).toEqual([]);
  });
});
