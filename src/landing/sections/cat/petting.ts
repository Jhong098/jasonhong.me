// He strokes the cat. His palm follows points on the cat's head and back, wherever they move.
import { Object3D, Vector3 } from 'three';
import { clamp, ease } from '../../math';
import { positionOf, type Arm } from '../../scene/arm';

/** Brow, crown, back of the head, neck, shoulders: place and which way is out, in metres. */
const STROKE = [
  { z: 0.03, y: 0.372, out: [0, 1, -0.22], bone: 'head' },
  { z: 0.012, y: 0.36, out: [0, 1, -0.36], bone: 'head' },
  { z: -0.005, y: 0.34, out: [0, 1, -0.55], bone: 'head' },
  { z: -0.022, y: 0.305, out: [0, 0.8, -0.7], bone: 'neck' },
  { z: -0.045, y: 0.262, out: [0, 1, -0.45], bone: 'chest' }
] as const;
/** Seconds for one stroke and the way back, and the share of it spent touching. */
const SECONDS = 2.7;
const TOUCHES = 0.66;
const REACH = { in: 0.75, out: 0.45 };
const FIRST_PHASE = 0.92;
const STILL_PHASE = 0.2;

export function createPetting(arm: Arm, cat: Object3D, model: Object3D, bones: Record<string, Object3D>) {
  cat.updateMatrixWorld(true);
  const points = STROKE.map(({ z, y, out, bone }) => {
    const point = new Object3D();
    point.position.copy(bones[bone].worldToLocal(model.localToWorld(new Vector3(-0.009, y, z))));
    bones[bone].add(point);
    return { point, out: new Vector3(...out).normalize() };
  });
  const palm = new Vector3();
  const out = new Vector3();
  const fingers = new Vector3();
  const elbow = new Vector3(0.35, -0.75, -0.55);
  let reached = 0;
  let phase = STILL_PHASE;

  return {
    /** 0 to 1: how far his hand has come */
    amount: 0,
    /** How firmly the hand presses on the head */
    press: 0,
    /** Call after the cat has moved. Moves his arm. */
    update(dt: number, wanted: boolean, calm: boolean, snap: boolean) {
      if (wanted || reached > 0.02) phase = (phase + (calm ? 0 : dt / SECONDS)) % 1;
      if (!wanted && reached < 0.02) phase = FIRST_PHASE;
      if (snap && wanted) phase = STILL_PHASE;
      reached = snap
        ? Number(wanted)
        : clamp(reached + (Math.sign(Number(wanted) - reached) * dt) / (wanted ? REACH.in : REACH.out), 0, 1);
      this.amount = ease(reached, 0, 1);

      const touching = phase < TOUCHES;
      const back = (phase - TOUCHES) / (1 - TOUCHES);
      const along = touching ? ease(phase / TOUCHES, 0, 1) : 1 - ease(back, 0, 1);
      const lift = touching ? 0 : Math.sin(back * Math.PI) * 0.075;
      const pressing = touching ? Math.min(1, Math.min(phase, TOUCHES - phase) * 14) : 0;
      this.press = this.amount * pressing * (1 - ease(along, 0.55, 0.8));
      if (this.amount < 0.002) return;

      cat.updateMatrixWorld(true);
      const place = along * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(place));
      palm.copy(positionOf(points[i].point)).lerp(positionOf(points[i + 1].point), place - i);
      out.copy(points[i].out).lerp(points[i + 1].out, place - i).normalize().applyQuaternion(cat.quaternion);
      fingers.set(0.95, -0.2, -0.16).applyQuaternion(cat.quaternion);
      fingers.addScaledVector(out, -fingers.dot(out)).normalize();
      // The wrist sits above the fur and behind the palm
      palm.addScaledVector(out, 0.025 + lift).addScaledVector(fingers, -0.088);
      arm.reach(palm, fingers, out.clone().negate(), this.amount, elbow, 0.09);
    }
  };
}
