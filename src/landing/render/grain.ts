// Printed paper: fine speckle and a few ink flecks, multiplied over the finished picture. The
// prototype laid this over the page as a second layer; here it is part of the last pass.
import { CanvasTexture, RepeatWrapping, Vector2 } from 'three';

const SIZE = 512;
const STRENGTH = 0.3;
/** Seconds before the pattern shifts, so the paper feels alive. */
const SHIFT_EVERY = 0.9;
const SHARPEST = 1.5;

export const GRAIN = /* glsl */ `
  uniform sampler2D uGrain;
  uniform vec2 uGrainShift;
  uniform float uGrainScale;
  /** Last thing on the way to the screen: works on colours already converted for it. */
  vec3 onPaper(vec3 colour) {
    vec3 grain = texture2D(uGrain, gl_FragCoord.xy * uGrainScale + uGrainShift).rgb;
    return colour * mix(vec3(1.), grain, ${STRENGTH});
  }
`;

const smooth = (t: number) => t * t * (3 - 2 * t);

function drawTile() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(SIZE, SIZE);
  const cells = 128;
  const values = Float32Array.from({ length: cells * cells }, Math.random);
  // Wraps round, so the tiles join without seams
  const at = (i: number, j: number) => values[(j % cells) * cells + (i % cells)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [(x / SIZE) * cells, (y / SIZE) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [smooth(u - i), smooth(v - j)];
      const soft =
        (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
        (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
      const speck = 255 * Math.min(1, 0.5 + Math.random() * 1.5);
      const fleck = soft < 0.07;
      image.data.set(
        fleck ? [speck * 0.72, speck * 0.6, speck * 0.68, 255] : [speck, speck, speck, 255],
        (y * SIZE + x) * 4
      );
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export function createGrain(calm: boolean) {
  const texture = new CanvasTexture(drawTile());
  texture.wrapS = texture.wrapT = RepeatWrapping;
  const uniforms = {
    uGrain: { value: texture },
    uGrainShift: { value: new Vector2() },
    uGrainScale: { value: 1 }
  };
  let since = 0;
  return {
    uniforms,
    /** `ratio`: drawing buffer pixels per CSS pixel */
    resize(ratio: number) {
      uniforms.uGrainScale.value = Math.min(devicePixelRatio, SHARPEST) / (SIZE * ratio);
    },
    update(dt: number) {
      since += dt;
      if (calm || since < SHIFT_EVERY) return;
      since = 0;
      uniforms.uGrainShift.value.set(Math.random(), Math.random());
    },
    dispose: () => texture.dispose()
  };
}
