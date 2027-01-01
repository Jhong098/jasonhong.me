import { expect, test } from 'vitest';
import { OUTFITS } from '../../src/landing/outfits';
import { PALETTE } from '../../src/landing/palette';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio, 1 to 21 */
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

test('contrast is measured the WCAG way', () => {
  expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21);
});

test.each(OUTFITS)('$name: section text is readable', ({ text, bg }) => {
  expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
});

test.each(['ink', 'blue'] as const)('%s is readable on paper', (colour) => {
  expect(contrast(PALETTE[colour], PALETTE.paper)).toBeGreaterThanOrEqual(4.5);
});

test('outfits are stored at their own id', () => {
  expect(OUTFITS.map((outfit) => outfit.id)).toEqual([0, 1, 2, 3]);
});
