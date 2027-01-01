export const RADIANS = Math.PI / 180;

export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Blends sizes evenly: halfway from 1 to 4 is 2. */
export const mixScale = (a: number, b: number, t: number) =>
  Math.exp(mix(Math.log(a), Math.log(b), t));

/** 0 before `from`, 1 after `to`, easing in between. */
export function ease(x: number, from: number, to: number) {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Like `ease`, with a softer start and end. */
export function easeSoft(x: number, from: number, to: number) {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Share of the way to go this frame, so motion feels the same at any frame rate. */
export const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
