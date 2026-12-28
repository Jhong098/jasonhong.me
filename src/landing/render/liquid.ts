// The liquid that follows the cursor on the first screen: a small simulation whose four colour
// channels are the dyes of the four outfits.
import {
  HalfFloatType,
  LinearFilter,
  NoBlending,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget
} from 'three';
import { approach, clamp, ease } from '../math';
import type { Frame } from '../types';
import type { Pass } from './pass';
import { FULL_SCREEN } from './shaders';

const WIDTH = 320;
const HEIGHT = 200;
/** How closely the brush follows the cursor, per second. */
const BRUSH_RATE = 13;
/** Speeds, in screens a second, at which the brush begins to leave liquid and leaves it fully. */
const POURS = { from: 0.02, to: 0.22 };
const BRUSH = { wide: 0.2, tall: 0.15, growth: 0.035, most: 0.07 };
const FADE_RATE = 0.7;
const DRAG = { most: 0.09, share: 0.7 };

const SIMULATE = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uPrevious;
  uniform vec2 uFrom, uTo, uDrag;
  uniform vec4 uDye;
  uniform float uPour, uFade, uAspect, uRadius;
  void main() {
    vec2 aspect = vec2(uAspect, 1.), here = vUv * aspect;
    vec2 pixel = 1. / vec2(${WIDTH}., ${HEIGHT}.);
    vec2 start = uFrom * aspect, along = uTo * aspect - start;
    float t = clamp(dot(here - start, along) / max(dot(along, along), 1e-6), 0., 1.);
    float away = length(here - start - along * t);
    vec2 source = vUv - uDrag * (1. - smoothstep(uRadius * .45, uRadius * 1.5, away));
    vec4 dye = texture2D(uPrevious, source) * .94
      + (texture2D(uPrevious, source + vec2(pixel.x, 0.)) + texture2D(uPrevious, source - vec2(pixel.x, 0.))
       + texture2D(uPrevious, source + vec2(0., pixel.y)) + texture2D(uPrevious, source - vec2(0., pixel.y))) * .015;
    dye *= uFade;
    float brush = min(1., (1. - smoothstep(0., uRadius, away)) * uPour * 1.7);
    dye *= 1. - (1. - uDye) * smoothstep(.15, .75, brush);
    gl_FragColor = max(dye, uDye * brush);
  }
`;

export const LIQUID_BYTES = 2 * WIDTH * HEIGHT * 8;

export function createLiquid(pass: Pass) {
  const options = {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false
  } as const;
  let front = new WebGLRenderTarget(WIDTH, HEIGHT, options);
  let back = new WebGLRenderTarget(WIDTH, HEIGHT, options);
  const uniforms = {
    uPrevious: { value: front.texture },
    uFrom: { value: new Vector2() },
    uTo: { value: new Vector2() },
    uDrag: { value: new Vector2() },
    uDye: { value: new Vector4(1, 0, 0, 0) },
    uPour: { value: 0 },
    uFade: { value: 1 },
    uAspect: { value: 1 },
    uRadius: { value: BRUSH.wide }
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: FULL_SCREEN,
    fragmentShader: SIMULATE,
    depthTest: false,
    blending: NoBlending
  });
  const brush = new Vector2(0.5, 0.5);
  let wasInside = false;

  return {
    get texture() {
      return front.texture;
    },
    compile: () => pass.compile(material, back),
    update({ dt, snap, calm, cursor, visitor, story, viewport }: Frame) {
      const x = (cursor.x + 1) / 2;
      const y = (1 - cursor.y) / 2;
      if (!cursor.inside || !wasInside) brush.set(x, y);
      wasInside = cursor.inside;
      uniforms.uFrom.value.copy(brush);
      const share = snap ? 1 : approach(BRUSH_RATE, dt);
      const movedX = (x - brush.x) * share;
      const movedY = (y - brush.y) * share;
      brush.x += movedX;
      brush.y += movedY;
      uniforms.uTo.value.copy(brush);

      const aspect = viewport.width / viewport.height;
      const speed = Math.hypot(movedX * aspect, movedY) / Math.max(dt, 0.008);
      const drag = (moved: number) => clamp(moved, -DRAG.most, DRAG.most) * DRAG.share;
      uniforms.uDrag.value.set(drag(movedX), drag(movedY));
      uniforms.uDye.value.setScalar(0).setComponent(visitor.chosen, 1);
      uniforms.uPour.value =
        !calm && cursor.inside && story.hero ? ease(speed, POURS.from, POURS.to) : 0;
      uniforms.uRadius.value =
        (viewport.tall ? BRUSH.tall : BRUSH.wide) + Math.min(BRUSH.most, speed * BRUSH.growth);
      uniforms.uFade.value = Math.exp(-dt * FADE_RATE);
      uniforms.uAspect.value = aspect;
      uniforms.uPrevious.value = front.texture;
      pass.draw(material, back);
      [front, back] = [back, front];
    },
    dispose() {
      front.dispose();
      back.dispose();
      material.dispose();
    }
  };
}
