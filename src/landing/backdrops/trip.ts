// The trip behind Traveller: one long street that passes as the passport turns, with a landmark
// resting beside him at each stop. scripts/trip-layers.mjs draws it.
import { Vector2, Vector3, type Camera } from 'three';
import layers from '../images/trip-layers.png?url';
import { height, tiles } from '../images/trip-layers.json';
import { clamp, ease } from '../math';
import { createGrid, facingAngle, floorAt, loadLayers } from './layers';
import type { Backdrop } from './pixels';

/**
 * Front to back. `pass`: cells sideways from one stop to the next. `turn`: cells per degree the
 * camera turns. `rise`: cells it still has to come up as he arrives.
 */
const LAYERS = [
  { name: 'street', pass: 250, turn: 4.2, rise: 95 },
  { name: 'far town', pass: 120, turn: 2.8, rise: 62 },
  { name: 'hills', pass: 46, turn: 1.7, rise: 30 },
  { name: 'sky', pass: 7, turn: 0.8, rise: 0 }
] as const;
const SKY = 3;

/** The street is put together from tiles, one per stop, each with its landmark in the middle. */
const TILE = LAYERS[0].pass;
const FIRST_LANDMARK = 240;
const BEFORE = FIRST_LANDMARK - TILE / 2;
/** Ordinary streets in the image: past the last landmark, and a tile of it for other stops. */
const AFTER = 1615;
const PLAIN = [1780, 0];

/** Where the landmark stands across the screen, and the camera's angle there, in degrees. */
const BESIDE_HIM = { wide: 0.425, tall: 0.8 };
const AIM = { wide: 51, tall: 25.7 };
/** On phones the sun sits lower and behind him. */
const TALL_SKY = { x: 0.52, down: 26 };
/** On the timeline. */
const ARRIVES = { from: 10.62, to: 11.12 };
/** Each landmark lingers while its page is open: this share of the way passes evenly. */
const DRIFT = 0.12;
/** Metres ahead of him where the floor meets the street. */
const KERB_AHEAD = 2.1;

const shader = (stops: number) => /* glsl */ `
  uniform sampler2D uTrip;
  uniform vec2 uTripPan[${LAYERS.length}], uTripTiles[${stops}];
  uniform float uTripKerb;
  // Column and top row of the street in the image
  vec2 tripStreet(float x) {
    float end = ${BEFORE + TILE * stops}.;
    if (x < ${BEFORE}.) return vec2(mirrored(x, ${BEFORE}.), 0.);
    if (x >= end) return vec2(${AFTER}. + mirrored(x - end, ${2048 - AFTER}.), 0.);
    x -= ${BEFORE}.;
    return uTripTiles[int(x / ${TILE}.)] + vec2(mod(x, ${TILE}.), 0.);
  }
  vec4 tripLayer(int i, vec2 cell) {
    float y = cell.y + 239.;
    if (y > 239.5) return vec4(0.);
    vec2 from = i == 0 ? tripStreet(cell.x) : vec2(mirrored(cell.x, 1024.) + (i == 2 ? 1024. : 0.), i == 3 ? 480. : 240.);
    return texture2D(uTrip, (from + vec2(0., clamp(y, 0., 239.)) + .5) / vec2(2048., ${height}.));
  }
  vec3 trip(vec3 colour, vec2 uv, float near) {
    vec2 here = vec2(uv.x, 1. - uv.y) * uView / uPixel, g = here + vec2(uTripPan[0].x, -uTripKerb);
    vec2 cell = floor(g), inPixel = (g - cell) * uPixel;
    vec4 k = vec4(0.);
    if (cell.y > 0.) { // the pavement: a kerb of two lines, then a dotted floor that moves with the street
      float y = (cell.y - 5.) / 300.;
      if (y < 0.) k = vec4(cell.y < 1.5 || cell.y > 4.5 ? 1. : 0., 0., 1., 1.);
      else {
        float z = 1. / (y + .055);
        float x = (floor(here.x) - uView.x / uPixel * .5) / 480. * z * 6. + floor(uTripPan[0].x) * .2273;
        bool line = abs(fract(x + .5) - .5) < .045 && y > .012 || abs(fract(z * 1.9 + .5) - .5) < .045;
        k.r = line ? .36 * (1. - smoothstep(48., 72., cell.y)) : 0.;
      }
    } else for (int i = 0; i < ${LAYERS.length}; i++) { // the front-most layer that covers this place
      g = here + vec2(uTripPan[i].x, uTripPan[i].y - uTripKerb);
      cell = floor(g);
      k = tripLayer(i, cell);
      if (k.a > .5) {
        inPixel = (g - cell) * uPixel;
        break;
      }
    }
    float room = 1. - near, dotted = dotShape(inPixel, uPixel);
    colour = mix(colour, vec3(.434, .0212, .0423), k.b * min(1., room * 1.5));
    if (k.g > .5 && room > .6) return mix(colour, LAMP, dotted * mix(.45, 1., flicker(cell, .1)));
    return mix(colour, CREAM, step(dots8(mod(cell, 8.)), k.r * room) * dotted);
  }
`;

/** `stops`: their ids, in order. One without a landmark in the image gets an ordinary street. */
export async function createTrip(stops: string[], calm: boolean) {
  const texture = await loadLayers(layers);
  const grid = createGrid();
  const landmarks: Record<string, number[] | undefined> = tiles;
  const uniforms = {
    uTrip: { value: texture },
    uTripPan: { value: LAYERS.map(() => new Vector2()) },
    uTripTiles: { value: stops.map((id) => new Vector2(...(landmarks[id] ?? PLAIN))) },
    uTripKerb: { value: 200 }
  };
  const facing = new Vector3();
  const last = stops.length - 1;
  let place = 0;

  /** Which landmark is beside him, 0 for the first; in between he is on the way. */
  function placeAt(stop: number) {
    const inside = clamp(stop, 0, last);
    if (calm) return Math.round(inside);
    if (stop !== inside) return inside + (stop - inside) * DRIFT;
    const from = Math.min(Math.floor(stop), last - 1);
    return from + (stop - from) * DRIFT + ease(stop - from, 0.2, 0.8) * (1 - DRIFT);
  }

  return {
    shader: shader(stops.length),
    call: 'trip',
    uniforms,
    resize: grid.resize,
    /**
     * `stop`: how far along the trip he is, 0 at the first stop. Depends on this, `time` and the
     * camera alone, so scrolling back undoes it exactly.
     */
    update(camera: Camera, stop: number, time: number, tall: boolean) {
      const { columns, rows, snapped } = grid;
      const side = tall ? 'tall' : 'wide';
      const angle = facingAngle(camera, facing);
      uniforms.uTripKerb.value = snapped(floorAt(camera, facing, KERB_AHEAD) * rows);
      place = placeAt(stop);
      const turned = calm ? 0 : clamp(angle - AIM[side], -60, 60);
      const below = calm ? 0 : 1 - ease(time, ARRIVES.from, ARRIVES.to);
      LAYERS.forEach(({ pass, turn, rise }, i) => {
        const low = tall && i === SKY;
        uniforms.uTripPan.value[i].set(
          snapped(FIRST_LANDMARK + place * pass + turned * turn - columns * (low ? TALL_SKY.x : BESIDE_HIM[side])),
          -snapped(below * rise + (low ? TALL_SKY.down : 0))
        );
      });
    },
    /** For the browser tests: how far each layer has moved, and where each landmark is, 0 to 1. */
    inspect: () => ({
      pans: uniforms.uTripPan.value.map(({ x, y }) => [x, y]),
      place,
      landmarks: stops.map(
        (id, i) => id in tiles && (FIRST_LANDMARK + i * TILE - uniforms.uTripPan.value[0].x) / grid.columns
      )
    }),
    dispose: () => texture.dispose()
  } satisfies Backdrop & Record<string, unknown>;
}
