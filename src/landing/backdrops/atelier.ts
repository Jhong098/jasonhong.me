// His studio behind Painter: the walls unrolled into one strip that slides as the camera swings
// round him. Everything is mixed from the section colour, so the room follows the picture on the
// easel. scripts/atelier-layers.mjs draws it.
import { Vector2, Vector3, type Camera } from 'three';
import layers from '../images/atelier-layers.png?url';
import { clamp, ease } from '../math';
import { createGrid, facingAngle, floorAt, loadLayers } from './layers';
import type { Backdrop } from './pixels';

/** Front to back: cells sideways per degree the camera turns. */
const TURN = { furniture: 6.6, wall: 5.6, outside: 3.6 };
const LAYERS = Object.values(TURN);
/** The camera turns less on phones. */
const TALL_TURN = 0.79;
/** Column in the middle of the view when the camera is at his eyes, half way round him. */
const MIDDLE = 1021;
/** The furniture comes up as we arrive: cells, and when on the timeline. */
const RISES = { cells: 110, from: 7.2, to: 7.65 };
/** Metres ahead of him where the floor meets the wall, and how high and low it may be on screen. */
const WALL_AHEAD = 2.2;
const FLOOR = { highest: 0.4, lowest: 1.1 };

const SHADER = /* glsl */ `
  uniform sampler2D uAtelier;
  uniform vec2 uAtelierPan[${LAYERS.length}];
  uniform float uAtelierFloor;
  const vec3 ACCENT = vec3(1., .078, .112);
  vec4 atelierLayer(int i, vec2 cell) {
    float y = cell.y + 319.;
    if (y > 319.5 || y < 0. && i == 0) return vec4(0.);
    vec2 from = vec2(mirrored(cell.x, i == 2 ? 1024. : 2048.), clamp(y, 0., 319.) + 320. * float(i));
    return texture2D(uAtelier, (from + .5) / vec2(2048., 960.));
  }
  // Floorboards with spilled paint
  vec4 atelierFloor(float x, float y, float fades) {
    float z = 1. / (y + .055);
    x = x / 480. * z * 6. + floor(uAtelierPan[0].x) * .2273;
    vec2 q = vec2(x * .3, z * .55), id = floor(q);
    vec2 e = (fract(q) - .5 - (vec2(randomAt(id + 3.), randomAt(id + 8.)) - .5) * .4) * vec2(1., 1.3);
    if (randomAt(id) > .62 && length(e) + (randomAt(floor(q * 9.)) - .5) * .1 < .17)
      return randomAt(id + 5.) > .5 ? vec4(0., 1., 0., 1.) : vec4(0., 0., 1., 1.);
    return vec4(abs(fract(x + .5) - .5) < .04 && y > .012 ? .45 * fades : 0., 0., 0., 0.);
  }
  vec3 atelier(vec3 colour, vec2 uv, float near) {
    vec2 here = vec2(uv.x, 1. - uv.y) * uView / uPixel, g = here + vec2(uAtelierPan[1].x, -uAtelierFloor);
    vec2 cell = floor(g), inPixel = (g - cell) * uPixel;
    vec4 k = vec4(0.);
    if (cell.y >= 5.) k = atelierFloor(floor(here.x) - uView.x / uPixel * .5, (cell.y - 5.) / 300., 1. - smoothstep(60., 95., cell.y));
    else if (cell.y > 0.) k = vec4(cell.y < 1.5 || cell.y > 4.5 ? 1. : 0., 0., 1., 1.); // skirting board
    else for (int i = 0; i < ${LAYERS.length}; i++) { // the front-most layer that covers this place
      g = here + vec2(uAtelierPan[i].x, uAtelierPan[i].y - uAtelierFloor);
      cell = floor(g);
      k = atelierLayer(i, cell);
      if (k.a > .5) {
        inPixel = (g - cell) * uPixel;
        break;
      }
    }
    float room = 1. - near, dotted = dotShape(inPixel, uPixel);
    colour = mix(colour, colour * vec3(.42, .34, .5), k.b * min(1., room * 1.5));
    if (k.g > .5 && room > .6) return mix(colour, ACCENT, dotted);
    return mix(colour, CREAM, step(dots8(mod(cell, 8.)), k.r * room) * dotted);
  }
`;

export async function createAtelier(calm: boolean) {
  const texture = await loadLayers(layers);
  const grid = createGrid();
  const uniforms = {
    uAtelier: { value: texture },
    uAtelierPan: { value: LAYERS.map(() => new Vector2()) },
    uAtelierFloor: { value: 240 }
  };
  const facing = new Vector3();
  return {
    shader: SHADER,
    call: 'atelier',
    uniforms,
    resize: grid.resize,
    /**
     * `centre`: the point of the screen the view turns around, 0 to 1. Depends on `time` and the
     * camera alone, so scrolling back undoes it exactly.
     */
    update(camera: Camera, centre: number, time: number, tall: boolean) {
      const { columns, rows, snapped } = grid;
      let angle = facingAngle(camera, facing);
      if (angle > 0) angle -= 360; // the camera only ever turns one way round him
      const floor = clamp(floorAt(camera, facing, WALL_AHEAD), FLOOR.highest, FLOOR.lowest);
      uniforms.uAtelierFloor.value = snapped(floor * rows);
      const below = calm ? 0 : (1 - ease(time, RISES.from, RISES.to)) * RISES.cells;
      LAYERS.forEach((turn, i) =>
        uniforms.uAtelierPan.value[i].set(
          snapped(MIDDLE + (angle + 180) * turn * (tall ? TALL_TURN : 1) - columns * centre),
          i === 0 ? -snapped(below) : 0
        )
      );
    },
    dispose: () => texture.dispose()
  } satisfies Backdrop & Record<string, unknown>;
}
