// Backdrops are drawn in square pixels: cream dots in an even 8 x 8 pattern, yellow lights, and
// solid shapes a shade darker than the section colour.
import type { Viewport } from '../types';

/** A drawn world behind a section. The compositor adds its shader code to the last pass. */
export interface Backdrop {
  /** Declares its uniforms and defines `vec3 <call>(vec3 colour, vec2 uv, float near)` */
  shader: string;
  call: string;
  uniforms: Record<string, { value: unknown }>;
  resize(viewport: Viewport): void;
  dispose(): void;
}

/** The dots themselves, also used by the canvases on the easel. */
export const DOTS = /* glsl */ `
  const vec3 CREAM = vec3(.888, .838, .745), LAMP = vec3(1., .597, .0467);
  float dots2(vec2 a) {
    a = floor(a);
    return fract(a.x / 2. + a.y * a.y * .75);
  }
  float dots8(vec2 a) {
    return ((dots2(.25 * a) * .25 + dots2(.5 * a)) * .25 + dots2(a)) + .0078;
  }
  // Leaves a gap between pixels large enough to have one
  float dotShape(vec2 inPixel, float size) {
    return size > 3.5 ? step(max(inPixel.x, inPixel.y), size - 1.) : 1.;
  }
`;

/** Shared by all backdrops, after DOTS. The compositor sets the uniforms. */
export const CELLS = /* glsl */ `
  uniform vec2 uView; // drawing buffer pixels
  uniform float uPixel, uNow; // size of a backdrop pixel; seconds, standing still with reduced motion
  float randomAt(vec2 p) {
    p = fract(p * vec2(.1031, .1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 43.7);
  }
  // A drawing that is mirrored at its ends, so it never stops
  float mirrored(float x, float width) {
    x = mod(x, width * 2.);
    return x > width - .5 ? width * 2. - 1. - x : x;
  }
  // 1 while a lit window is on, 0 for the moments it is off
  float flicker(vec2 cell, float off) {
    float s = randomAt(cell);
    return step(off, randomAt(vec2(cell.x + floor(uNow * (.12 + s * .2) + s * 9.) * 7., cell.y + 3.)));
  }
`;

/** Rows of pixels on the screen. */
const ROWS = 300;
/** Size of a backdrop pixel, in drawing buffer pixels. */
export const pixelSize = (bufferHeight: number) => Math.max(1, Math.ceil(bufferHeight / ROWS - 0.05));

/** Phones get finer pixels in the cafe and on the canvases. */
const TALL_PIXELS = 0.6;
export function finePixelSize({ bufferHeight, tall }: Viewport) {
  const pixel = pixelSize(bufferHeight);
  return tall ? Math.max(1, Math.round(pixel * TALL_PIXELS)) : pixel;
}
