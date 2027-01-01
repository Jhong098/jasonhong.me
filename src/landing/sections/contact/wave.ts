// He raises his left hand and waves. Posed by hand over whatever his arm is doing.
import { Vector3 } from 'three';
import { ease } from '../../math';
import type { Avatar } from '../../scene/avatar';

/** Seconds. */
const WAVE = { length: 2.9, up: 0.42, down: 0.5, starts: [0.3, 0.6] } as const;
/** Radians a second, and where his hand stays with reduced motion. */
const SWINGS = 11;
const STILL = 0.15;
/** From his shoulder to his wrist, in metres. */
const WRIST = { x: 0.15, y: 0.17, z: 0.1, swing: 0.045 };
const FINGERS = { x: 0.12, y: 1, z: 0.05, swing: 0.42 };
const PALM = new Vector3(0, -0.05, 1);
const ELBOW = new Vector3(0.8, -0.7, -0.1);
const ARC = 0.02;

export function createWave({ arms }: Avatar, calm: boolean) {
  let since = Infinity;
  const wrist = new Vector3();
  const fingers = new Vector3();
  return {
    get done() {
      return since > WAVE.length;
    },
    /** 0 to 1: how far his hand is up. */
    raised: 0,
    start() {
      since = 0;
    },
    stop() {
      since = Infinity;
    },
    /** `share` fades it in while we get to him. */
    update(dt: number, share: number) {
      since += dt;
      this.raised = calm
        ? share
        : ease(since, 0, WAVE.up) * (1 - ease(since, WAVE.length - WAVE.down, WAVE.length)) * share;
      if (this.raised < 0.002) return;
      const swing = calm ? STILL : Math.sin((since - WAVE.up) * SWINGS) * ease(since, ...WAVE.starts);
      wrist.copy(arms.left.shoulder());
      wrist.x += WRIST.x + swing * WRIST.swing;
      wrist.y += WRIST.y;
      wrist.z += WRIST.z;
      fingers.set(FINGERS.x + swing * FINGERS.swing, FINGERS.y, FINGERS.z);
      arms.left.reach(wrist, fingers, PALM, this.raised, ELBOW, ARC);
    }
  };
}
