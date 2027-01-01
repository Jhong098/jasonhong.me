import { expect, test } from 'vitest';
import { CAP } from '../../src/landing/scene/hair-tuck';

// Printed by travel.py when it modelled the cap. A cap made again with other numbers needs the
// new ones here and in hair-tuck.ts, or his hair pokes through.
const PRINTED = { c: [0, 0.0415, -0.1146], tilt: -0.2269, a: 0.1075, bf: 0.1165, bb: 0.113, h: 0.127, e: 2.35 };

test('the hair is drawn in to the shape of the cap', () => {
  expect(CAP).toEqual({
    centre: PRINTED.c,
    tilt: PRINTED.tilt,
    halfWidth: PRINTED.a,
    front: PRINTED.bf,
    back: PRINTED.bb,
    height: PRINTED.h,
    power: PRINTED.e
  });
});
