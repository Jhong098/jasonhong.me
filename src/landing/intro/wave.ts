// He waves with his right hand and looks at the visitor. Comes right after the avatar's own
// movement in each frame, and leaves him exactly in it.
import { Quaternion, Vector3, type Object3D } from 'three';
import { clamp, ease } from '../math';
import type { Avatar } from '../scene/avatar';
import type { Frame, Layer } from '../types';
import type { Intro } from './index';
import { TIMES, WAVE } from './config';

const FINGERS = /^Right(Index|Middle|Ring|Pinky|Thumb)\d$/;
const PALM = new Vector3(0, 0, 1); // to the visitor

/** Make it before he moves: his fingers stretch to the way he was modelled. */
export function createWave(avatar: Avatar, intro: Intro): Layer & { raised(): number } {
  const { right } = avatar.arms;
  const fingers: [Object3D, Quaternion][] = [];
  avatar.model.traverse((bone) => {
    if (FINGERS.test(bone.name)) fingers.push([bone, bone.quaternion.clone()]);
  });
  const elbow = new Vector3(...WAVE.elbow).normalize();
  const lean = new Vector3();
  let time = 0;
  let strength = 1;
  let raised = 0;

  return {
    /** How far his hand is up, 0 to 1. */
    raised: () => raised,
    update({ dt, viewport }: Frame) {
      raised = 0;
      if (intro.waving()) {
        time += dt;
        if (intro.interrupted()) strength = Math.max(0, strength - dt / TIMES.waveStops);
        const t = clamp(time / TIMES.wave, 0, 1);
        raised = ease(t, 0, 0.24) * (1 - ease(t, 0.76, 1)) * strength;
        if (t === 1 || !strength) intro.end();
        else {
          const swing =
            Math.sin(((t - 0.2) / 0.6) * Math.PI * 2 * WAVE.swings) *
            ease(t, 0.16, 0.26) * (1 - ease(t, 0.74, 0.86));
          const { out, swing: aside, lean: along } = viewport.tall ? WAVE.tall : WAVE.wide;
          const goal = right.shoulder().add(lean.set(swing * aside - out, WAVE.up, WAVE.forward));
          avatar.head.rotateZ(WAVE.head.tilt * raised);
          avatar.head.rotateY(WAVE.head.turn * raised);
          right.reach(goal, lean.set(swing * along, 1, 0).normalize(), PALM, raised, elbow, 0.02);
          for (const [bone, stretched] of fingers) bone.quaternion.slerp(stretched, raised * WAVE.fingers);
          avatar.model.updateMatrixWorld(true);
        }
      }
      avatar.greeting = raised;
    },
    dispose() {}
  };
}
