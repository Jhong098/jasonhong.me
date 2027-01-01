// Brush marks on a 2D canvas, and the order in which he fills a picture when he finishes it.
// Places on the picture are shares of it, 0 to 1, from the top left.
export type Spot = readonly [x: number, y: number];

/** Pixels. The marks are masks, so they need not be sharp. */
export const MASK_WIDTH = 512;
const FINISH_MASK_HEIGHT = 660;
const FINISH_BRUSH = 0.17;
/** He goes from side to side this many times on the way down. */
const SWEEPS = 11;

export function createSurface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

/** Where his brush is when this share of the finishing pass is done. */
export function finishingSpot(share: number): Spot {
  const place = Math.min(1, Math.max(0, share)) * SWEEPS;
  const sweep = Math.min(SWEEPS - 1, Math.floor(place));
  const along = place - sweep;
  const side = (i: number) => (i % 2 ? 0.98 : 0.02);
  return [side(sweep) + (side(sweep + 1) - side(sweep)) * along, (sweep + along) / SWEEPS];
}

/** One mark made of many thin hairs. `width` is in pixels. */
export function paintMark(
  context: CanvasRenderingContext2D, from: Spot, to: Spot, width: number, colour: string,
  random: () => number = Math.random
) {
  const { width: w, height: h } = context.canvas;
  const hairs = Math.max(6, Math.floor(width / 3));
  const across = Math.atan2((to[1] - from[1]) * h, (to[0] - from[0]) * w) + Math.PI / 2;
  const [ax, ay] = [Math.cos(across), Math.sin(across)];
  const loose = width * 0.2;
  context.strokeStyle = colour;
  context.lineCap = 'round';
  for (let i = 0; i < hairs; i++) {
    const offset = (i / (hairs - 1) - 0.5) * width;
    if (random() > 1 - (Math.abs(offset) / (width * 0.5)) ** 6 * 0.5) continue; // thin at the rim
    const stray = (amount: number) => (random() - 0.5) * loose * amount;
    context.lineWidth = (width / hairs) * (1.2 + random() * 1.4);
    context.beginPath();
    context.moveTo(from[0] * w + ax * offset + stray(0.5), from[1] * h + ay * offset + stray(0.5));
    context.lineTo(to[0] * w + ax * offset + stray(1), to[1] * h + ay * offset + stray(1));
    context.stroke();
  }
}

/** A picture whose brightness says when the finishing pass reaches each place. */
export function finishingOrder() {
  let seed = 7; // always the same marks
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const context = createSurface(MASK_WIDTH, FINISH_MASK_HEIGHT);
  context.fillStyle = 'rgb(244,244,244)';
  context.fillRect(0, 0, MASK_WIDTH, FINISH_MASK_HEIGHT);
  for (let t = 0.995; t >= 0; t -= 0.005) {
    const grey = Math.floor(t * 238);
    paintMark(
      context, finishingSpot(t), finishingSpot(t + 0.009), MASK_WIDTH * FINISH_BRUSH,
      `rgb(${grey},${grey},${grey})`, random
    );
  }
  return context.canvas;
}
