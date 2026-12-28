// The still picture of him as ink dots on a coarse grid, and their way there.
import { clamp } from '../math';
import { DOTS } from './config';

/** Order in which the places of a 4 x 4 block fill up. */
const PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const OPAQUE = 128;

interface Dot {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  /** Sets off at this share of the gathering */
  leaves: number;
}

/** `cover` has its final size. The dots land exactly on `still`, wherever the page shows it. */
export function createDots(still: HTMLImageElement, cover: HTMLCanvasElement, ink: string, paper: string) {
  const scale = cover.width / cover.clientWidth;
  const tall = cover.width < cover.height;
  const cell = Math.max(1, Math.round((cover.height / DOTS.rows) * (tall ? DOTS.tall : 1)));
  const small = document.createElement('canvas');
  small.width = Math.ceil(cover.width / cell);
  small.height = Math.ceil(cover.height / cell);
  const { width, height } = small;
  const context = small.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  const place = still.getBoundingClientRect();
  const cells = (length: number) => (length * scale) / cell;
  context.drawImage(still, cells(place.left), cells(place.top), cells(place.width), cells(place.height));
  const { data } = context.getImageData(0, 0, width, height);

  const filled = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height || data[(y * width + x) * 4 + 3] >= OPAQUE;
  const dots: Dot[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (data[at + 3] < OPAQUE) continue;
      const light = (data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11) / 255;
      const outline = !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1);
      const dark = light ** 1.5 * 1.12 < (PATTERN[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      if (!outline && !dark) continue;
      const angle = Math.random() * 2 * Math.PI;
      const away = DOTS.from + Math.random() * (DOTS.to - DOTS.from);
      dots.push({
        x,
        y,
        fromX: x + Math.cos(angle) * away * DOTS.spread,
        fromY: y + Math.sin(angle) * away,
        leaves: Math.random() * DOTS.lastLeaves
      });
    }
  }

  context.fillStyle = ink;
  let landed = false;
  return {
    /** `gathered`: 0 to 1. Covers everything that was on `target`. */
    draw(target: CanvasRenderingContext2D, gathered: number) {
      if (!landed) {
        landed = gathered === 1;
        context.clearRect(0, 0, width, height);
        for (const { x, y, fromX, fromY, leaves } of dots) {
          const way = clamp((gathered - leaves) / DOTS.travels, 0, 1);
          if (!way) continue;
          const left = (1 - way) ** 3;
          context.fillRect(Math.round(x + (fromX - x) * left), Math.round(y + (fromY - y) * left), 1, 1);
        }
      }
      target.fillStyle = paper;
      target.fillRect(0, 0, target.canvas.width, target.canvas.height);
      target.imageSmoothingEnabled = false;
      target.drawImage(small, 0, 0, width * cell, height * cell);
    }
  };
}

export type Dots = ReturnType<typeof createDots>;
