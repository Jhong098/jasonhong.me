import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { createCamera } from '../../src/landing/scene/camera';
import { QUALITY } from '../../src/landing/quality';
import { createStory } from '../../src/landing/story';
import type { Frame } from '../../src/landing/types';
import { createCanvasView } from '../../src/landing/sections/painter/view';
import poc from './fixtures/poc.json';

/** The first picture on its canvas, as in the prototype */
const WIDEST = 0.52 * (800 / 1030);

function lookFrom(time: number, width: number, height: number) {
  const view = createCamera();
  const { camera } = view;
  view.move = createCanvasView(camera, WIDEST);
  const story = createStory(6).advance({ time, goal: time, dt: 0, snap: true, calm: false, tall: false });
  const viewport = {
    width, height, bufferWidth: width, bufferHeight: height, tall: width < height
  };
  const frame: Frame = {
    dt: 0, now: 0, time, goal: time, snap: true, story, viewport, calm: false,
    pointer: { x: 0, y: 0 }, cursor: { x: 0, y: 0, inside: false },
    visitor: { chosen: 0, picked: false }, outfit: null, centre: 0.5,
    quality: QUALITY.high
  };
  view.update(frame);
  return [...camera.position.toArray(), ...camera.getWorldDirection(new Vector3()).toArray()];
}

describe('camera', () => {
  for (const [name, recorded, width, height] of [
    ['wide', poc.cameraWide, 640, 360],
    ['tall', poc.cameraTall, 185, 400]
  ] as const) {
    test(`follows the prototype on a ${name} screen`, () => {
      expect(recorded.length).toBeGreaterThan(20);
      for (const [time, ...expected] of recorded) {
        const actual = lookFrom(time, width, height);
        // Within a millimetre, and a twentieth of a degree
        expected.forEach((value, i) =>
          expect(Math.abs(actual[i] - value), `part ${i} at ${time}`).toBeLessThan(0.001)
        );
      }
    });
  }
});
