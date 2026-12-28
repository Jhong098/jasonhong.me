import { expect, test } from 'vitest';
import { LIQUID } from '../../src/landing/intro/config';
import { frontAt } from '../../src/landing/intro/liquid';

const heights = Array.from({ length: 41 }, (_, i) => i / 40);

test('the liquid starts outside the screen and ends past it, so nothing jumps', () => {
  for (const height of heights) {
    expect(frontAt(height, 0, LIQUID.yellow)).toBeLessThan(0);
    expect(frontAt(height, 1, LIQUID.page)).toBeGreaterThan(1);
  }
});

test('yellow leads, blue follows, and the page comes last', () => {
  for (const height of heights) {
    for (let t = 0; t <= 1; t += 0.05) {
      expect(frontAt(height, t, LIQUID.yellow)).toBeGreaterThan(frontAt(height, t, LIQUID.page));
      expect(frontAt(height, t, LIQUID.blue)).toBeGreaterThan(frontAt(height, t, LIQUID.page));
    }
  }
});
