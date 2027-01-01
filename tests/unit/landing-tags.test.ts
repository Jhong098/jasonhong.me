import { describe, expect, test } from 'vitest';
import { iconFor } from '../../src/landing/link-icons';
import { placesFor } from '../../src/landing/sections/contact/places';
import { PAGE } from '../content';

describe('luggage tags', () => {
  test('four hang where the prototype has them', () => {
    const [a, b, c, d] = placesFor(4);
    const expected = [[a, -0.088, 0.066, 0.036], [b, 0.088, 0.066, -0.036], [c, -0.088, 0.306, 0.063], [d, 0.088, 0.306, -0.063]] as const;
    for (const [place, across, below, inwards] of expected) {
      expect(place.across).toBeCloseTo(across, 2);
      expect(place.below).toBe(below);
      expect(place.inwards).toBeCloseTo(inwards, 2);
    }
    expect([a, b, c, d].map(({ turn }) => turn), 'the lower ones turn first').toEqual([2, 3, 0, 1]);
  });

  test.each([1, 2, 3, 4, 5, 6])('%i tags are apart and even', (count) => {
    const places = placesFor(count);
    expect(places).toHaveLength(count);
    places.forEach((one, i) => {
      for (const other of places.slice(i + 1)) {
        const apart = Math.abs(one.across - other.across) > 0.17 || Math.abs(one.below - other.below) > 0.22;
        expect(apart).toBe(true);
      }
    });
    for (const row of [true, false]) {
      const sum = places.filter(({ short }) => short === row).reduce((all, { across }) => all + across, 0);
      expect(sum).toBeCloseTo(0, 9);
    }
    expect(places.map(({ turn }) => turn).sort()).toEqual(places.map((_, i) => i));
  });
});

test('links get an icon by where they go, and a globe when it is somewhere new', () => {
  const globe = iconFor('https://example.com/');
  const icons = ['mailto:a@example.com', 'https://github.com/a', 'https://linkedin.com/in/a', '/cv.pdf'].map(iconFor);
  expect(new Set([...icons, globe]).size).toBe(5);
  expect(iconFor('https://example.com/github.com/')).toBe(globe);
  for (const { href } of PAGE.links.contact) expect(iconFor(href)).not.toBe(globe);
});
