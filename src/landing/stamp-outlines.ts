// The outlines of passport stamps as SVG, around a centre at 0, 0. For .astro files only.
import type { STAMP_SHAPES } from './content/schema';

type Shape = (typeof STAMP_SHAPES)[number];

/** Corners of a regular polygon, as an SVG points list. */
const polygon = (corners: number, radius: number, turn = 0) =>
  Array.from({ length: corners }, (_, i) => {
    const angle = (i / corners) * Math.PI * 2 + turn;
    return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`;
  }).join(' ');

const rect = (w: number, h: number, more = '') =>
  `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" ${more}/>`;

export const OUTLINES: Record<Shape, (scale: number) => string> = {
  circle: (k) => `<circle r="${92 * k}"/>`,
  oval: (k) => `<ellipse rx="${106 * k}" ry="${72 * k}"/>`,
  rect: (k) => rect(204 * k, 152 * k, 'rx="8"'),
  hex: (k) => `<polygon points="${polygon(6, 102 * k)}"/>`,
  octagon: (k) => `<polygon points="${polygon(8, 100 * k, Math.PI / 8)}"/>`,
  diamond: (k) => rect(160 * k, 160 * k, 'rx="6" transform="rotate(45)"')
};
