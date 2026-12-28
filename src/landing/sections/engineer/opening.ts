// The way into Engineer and out again: he puts his headphones on and opens the laptop; later he
// shuts it before turning to the cat. The arms follow the scroll position exactly.
import { Vector3, type Object3D } from 'three';
import { LID } from '../../config/stage';
import { ease, mix } from '../../math';
import type { Avatar } from '../../scene/avatar';
import type { Frame } from '../../types';

const SHUT = -1.555;
/** Lid angle past which its light reaches his glasses. */
export const LIT = -0.75;

const LID_OPENS = [1.0, 1.22] as const;
const LID_SHUTS = [5.08, 5.25] as const;
const HANDS_LEAVE = [5.27, 5.36] as const;
/** From here to the end of the section his hands are on the keys, as in the clip. */
const TYPES_FROM = 1.7;
const LEAVES_FROM = 5;

const to = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function createOpening({ arms, root }: Avatar, lid: Object3D) {
  let angle: number = LID.open;
  return {
    get lit() {
      return angle > LIT;
    },
    update({ time, calm, story }: Frame) {
      const sitting = story.pose === 'sit';
      const leaving = time > LEAVES_FROM && !calm;
      const open = leaving
        ? 1 - ease(time, ...LID_SHUTS)
        : calm || time > 1.3 ? 1 : ease(time, ...LID_OPENS);
      angle = sitting || leaving ? mix(SHUT, LID.open, open) : LID.open;
      lid.rotation.x = angle;
      if (!sitting || calm || story.away || (time > TYPES_FROM && !leaving)) return;

      root.updateMatrixWorld(true);
      const toEars = ease(time, 0.68, 0.79) * (1 - ease(time, 0.92, 0.985));
      const above = 0.255 * (1 - ease(time, 0.8, 0.93));
      const toLid = leaving ? 1 - ease(time, ...HANDS_LEAVE) : ease(time, 0.93, 1);
      const onLap = leaving ? 0 : ease(time, 0.6, 0.62) * (1 - toLid);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const right = toLid * (1 - ease(angle, -0.95, -0.25));
      const left = toLid * (1 - ease(open, 0.75, 1));

      for (const [arm, side] of [[arms.left, 1], [arms.right, -1]] as const) {
        if (onLap > 0) {
          arm.reach(
            to(0.17 * side, 0.37, 0.2), to(-0.35 * side, -0.1, 1), to(-0.35 * side, -1, 0),
            onLap * (1 - toEars), to(0.6 * side, -0.7, -0.4)
          );
        }
        if (toEars > 0) {
          arm.reach(
            to(0.145 * side, 0.68 + above, 0), to(-0.12 * side, 1, 0), to(-side, 0, 0),
            toEars, to(0.75 * side, -0.6, 0.3)
          );
        }
      }
      if (left > 0) {
        // One hand steadies the base
        arms.left.reach(
          to(0.2, 0.345, 0.21), to(-0.25, -0.12, 1), to(-0.8, -0.6, 0), left, to(0.6, -0.7, -0.4)
        );
      }
      if (right > 0) {
        // The other holds the lid's edge as it turns
        const edge = LID.height + 0.055;
        arms.right.reach(
          to(-0.07, LID.y + edge * cos - 0.022 * sin, LID.z + edge * sin + 0.022 * cos),
          to(0, -cos, -sin), to(0, sin, -cos), right, to(-0.7, -0.6, -0.2)
        );
      }
    }
  };
}
