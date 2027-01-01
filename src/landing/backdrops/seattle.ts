// Seattle at night, behind Engineer. Five layers slide by their own amount as the camera turns and
// the page scrolls, so the mountain hangs back while the near blocks go past.
import { Vector2, Vector3, type Camera } from 'three';
import layers from '../images/seattle-layers.png?url';
import { clamp, ease, RADIANS } from '../math';
import { createGrid, facingAngle, loadLayers } from './layers';
import type { Backdrop } from './pixels';

/**
 * Back to front. `turn`: cells sideways per degree the camera turns. `tilt`: share of the camera's
 * tilt. `slide`: cells sideways per screen of reading the work log. `rise`: cells it comes up as he
 * sits down.
 */
const LAYERS = [
  { name: 'sky', turn: 3.4, tilt: 0.45, slide: 1, rise: 0 },
  { name: 'mountain', turn: 3.9, tilt: 0.55, slide: 3, rise: 10 },
  { name: 'far towers', turn: 4.8, tilt: 0.8, slide: 11, rise: 24 },
  { name: 'near blocks', turn: 5.9, tilt: 1, slide: 24, rise: 44 },
  { name: 'roof', turn: 6.4, tilt: 1, slide: 24, rise: 0 }
] as const;
/** The camera's angle at which the layers stand as they were drawn, in degrees. */
const AIM = -14;
const CELLS_PER_DEGREE = 5.333;
/** On the timeline. */
const RISES = { from: 0.55, to: 1.45 };
const SLIDES = { from: 1.5, to: 5.2 };

// Red is light, green is a lit window, blue is solid building, alpha covers what is behind.
// scripts/seattle-layers.mjs draws the image: 480 x 300 a layer, back to front from the top.
const SHADER = /* glsl */ `
  uniform sampler2D uCity;
  uniform vec2 uCityPan[${LAYERS.length}];
  vec3 city(vec3 colour, vec2 uv, float near) {
    vec2 here = vec2(uv.x, 1. - uv.y) * uView / uPixel, g, cell;
    float x;
    vec4 k;
    for (int i = ${LAYERS.length - 1}; i >= 0; i--) { // the front-most layer that covers this place
      g = here + uCityPan[i];
      cell = floor(g);
      x = mirrored(cell.x, 480.);
      k = texture2D(uCity, (vec2(x, clamp(cell.y, 0., 299.) + 300. * float(i)) + .5) / vec2(480., ${LAYERS.length * 300}.));
      if (k.a > .5) break;
    }
    k.r *= 1. - smoothstep(282., 302., cell.y);
    float room = 1. - near, dotted = dotShape((g - cell) * uPixel, uPixel);
    colour = mix(colour, vec3(.0065, .0203, .2122), k.b * min(1., room * 1.5));
    if (k.g > .5 && room > .6) return mix(colour, LAMP, dotted * mix(.25, 1., flicker(vec2(x, cell.y), .16)));
    return mix(colour, CREAM, step(dots8(vec2(x, mod(cell.y, 8.))), k.r * room) * dotted);
  }
`;

export async function createSeattle(calm: boolean) {
  const texture = await loadLayers(layers);
  const grid = createGrid();
  const uniforms = {
    uCity: { value: texture },
    uCityPan: { value: LAYERS.map(() => new Vector2()) }
  };
  const facing = new Vector3();
  return {
    shader: SHADER,
    call: 'city',
    uniforms,
    resize: grid.resize,
    /**
     * `centre`: the point of the screen the view turns around, 0 to 1. Depends on `time` and the
     * camera alone, so scrolling back undoes it exactly.
     */
    update(camera: Camera, centre: number, time: number) {
      let angle = facingAngle(camera, facing);
      if (angle > 30) angle -= 360; // the camera only ever turns one way round him
      const pitch = Math.asin(clamp(-facing.y, -1, 1)) / RADIANS;
      const { columns, rows, snapped } = grid;
      const read = calm ? 0 : clamp(time, SLIDES.from, SLIDES.to) - SLIDES.from;
      const below = calm ? 0 : 1 - ease(time, RISES.from, RISES.to);
      const down = clamp((pitch - 3) * 0.9, 0, 54);
      LAYERS.forEach(({ turn, tilt, slide, rise }, i) =>
        uniforms.uCityPan.value[i].set(
          snapped(240 + AIM * CELLS_PER_DEGREE + (angle - AIM) * turn - columns * centre + read * slide),
          snapped((300 - rows) * 0.7 + down * tilt - below * rise)
        )
      );
    },
    dispose: () => texture.dispose()
  } satisfies Backdrop & Record<string, unknown>;
}
