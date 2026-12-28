// The liquid that crosses the cover from left to right: a yellow edge, then blue, then nothing,
// so the finished page shows behind it.
import { PALETTE } from '../palette';
import { LIQUID } from './config';

/** Points along each front. */
const POINTS = 40;
/** Where a front sets off, and how far it goes, in screen widths. Its waves end past the edge. */
const WAY = { from: -0.35, length: 2 };

/** How far across the screen a front is at a height: 0 left, 1 right. `t`: 0 to 1. */
export const frontAt = (height: number, t: number, behind: number) =>
  WAY.from + t * WAY.length - behind +
  0.075 * Math.sin(height * 5.2 + t * 5 + behind * 3) +
  0.04 * Math.sin(height * 11 - t * 7 + behind * 9) -
  0.16 * (height - 0.45) ** 2;

export function drawLiquid(context: CanvasRenderingContext2D, t: number) {
  const { width, height } = context.canvas;
  const fill = (behind: number) => {
    context.beginPath();
    context.moveTo(-1, 0);
    for (let i = 0; i <= POINTS; i++) {
      context.lineTo(frontAt(i / POINTS, t, behind) * width, (i / POINTS) * height);
    }
    context.lineTo(-1, height);
    context.fill();
  };
  context.fillStyle = PALETTE.yellow;
  fill(LIQUID.yellow);
  context.fillStyle = PALETTE.blue;
  fill(LIQUID.blue);
  context.globalCompositeOperation = 'destination-out';
  fill(LIQUID.page);
  context.globalCompositeOperation = 'source-over';
}
