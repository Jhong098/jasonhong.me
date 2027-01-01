import { clamp } from '../math';

/** Something that pops in with a small bounce and leaves quickly. */
export interface Spring {
  value: number;
  speed: number;
}

export const spring = (): Spring => ({ value: 0, speed: 0 });

const STIFF = { in: 150, out: 260 };
const DAMP = { in: 13, out: 30 };

/** Moves towards `target` (0 or 1) and returns the new value, which may pass 1 for a moment. */
export function advance(s: Spring, target: 0 | 1, dt: number, snap: boolean) {
  if (snap) {
    s.value = target;
    s.speed = 0;
    return target;
  }
  const way = target ? 'in' : 'out';
  for (let i = 0; i < 2; i++) {
    const step = dt / 2;
    s.speed += ((target - s.value) * STIFF[way] - s.speed * DAMP[way]) * step;
    s.value += s.speed * step;
  }
  return (s.value = clamp(s.value, 0, 1.4));
}
