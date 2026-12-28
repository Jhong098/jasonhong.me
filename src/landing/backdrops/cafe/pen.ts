// Draws the room in code colours, which the shader in index.ts turns into square pixels:
// red is light, green with red is yellow lamplight, blue is solid.
export type Point = readonly [number, number];
export type Pen = ReturnType<typeof createPen>;

export const LIT = '#f00';
export const LAMP = '#ff0';
/** Light from 0 to 1, on something solid or see-through. */
export const tone = (light: number, solid = 1) => `rgb(${Math.floor(light * 255)},0,${solid * 255})`;
export const SOLID = tone(0);
const LINE = 4.5;

export function createPen(context: CanvasRenderingContext2D) {
  const stroke = (width: number, colour: string) => {
    if (!width) return;
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.stroke();
  };
  const path = (points: readonly Point[]) => {
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  };
  return {
    context,
    line(points: readonly Point[], width = LINE, colour = LIT) {
      path(points);
      stroke(width, colour);
    },
    box(x: number, y: number, width: number, height: number, fill: string | null, line = 0) {
      context.beginPath();
      context.rect(x, y, width, height);
      if (fill) {
        context.fillStyle = fill;
        context.fill();
      }
      stroke(line, LIT);
    },
    oval(x: number, y: number, a: number, b: number, fill: string | null, line = 0, colour = LIT) {
      context.beginPath();
      context.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
      if (fill) {
        context.fillStyle = fill;
        context.fill();
      }
      stroke(line, colour);
    },
    shape(points: readonly Point[], fill: string, line = 0) {
      path(points);
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      stroke(line, LIT);
    }
  };
}
