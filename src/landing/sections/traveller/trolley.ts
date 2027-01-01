// The suitcase stands beside him and tips onto two wheels when he walks, his right hand on the
// handle.
import { Group, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { mix } from '../../math';
import type { Avatar } from '../../scene/avatar';
import { positionOf } from '../../scene/arm';

/** Metres, as modelled: the axle of the two wheels he pulls it on, and the top of the handle. */
const AXLE = { y: 0.0265, z: -0.016 };
const HANDLE = 0.76;
const PARTS = ['case', 'wheel0', 'wheel1', 'wheel2', 'wheel3'];
/** Only the first two touch the ground while it is tipped. */
const ROLLING = 2;
const STANDS = { x: -0.36, z: -0.22 };
const ROLLS = { x: -0.29, z: -0.5, tip: 0.385 };
/** In front of him and to his left. It gets there in a curve, so it does not run into him */
const PARKS = { x: 0.72, z: 0.02, turn: -0.16, curve: 0.42 };
const TIP_RATE = 6;
/** Metres a second at a pace of 1. */
const SPEED = 1.15;
const BUMPS = { rate: 31, height: 0.0012 };
/** The closed hand of the painting clip fits the handle. */
const FINGER = /^Right(Index|Middle|Ring|Pinky|Thumb)\d\.quaternion$/;
const DOWN = new Vector3(0, -1, 0);
const ELBOW = new Vector3(-0.12, -0.3, -1);

export interface TrolleyState {
  /** 0 to 1, a little more while it pops in */
  size: number;
  rolling: boolean;
  /** Below zero he walks backwards */
  pace: number;
  /** 0 to 1: how much of his hand is on the handle */
  holds: number;
  /** 0 to 1: on its way to its place for the goodbye */
  parked: number;
  /** Seconds of animation */
  now: number;
}

export function createTrolley(avatar: Avatar, model: Object3D) {
  const root = new Group();
  const tip = new Group();
  tip.position.y = AXLE.y;
  const holder = new Group();
  holder.position.set(0, -AXLE.y, -AXLE.z);
  root.add(tip.add(holder));
  const [shell, ...wheels] = PARTS.map((name) => model.getObjectByName(name)!);
  holder.add(shell, ...wheels);
  holder.traverse((part) => (part.frustumCulled = false));

  const fingers = avatar.animations
    .find(({ name }) => name === 'paint')!
    .tracks.filter(({ name }) => FINGER.test(name))
    .map(({ name, values }) => ({
      bone: avatar.model.getObjectByName(name.split('.')[0])!,
      closed: new Quaternion().fromArray(values)
    }));
  const upperArm = avatar.model.getObjectByName('RightArm')!;

  let leaning = 0;
  let turned = 0;

  /** Puts his hand on the bar. */
  function grab(amount: number) {
    const bar = holder.localToWorld(new Vector3(0, HANDLE, -0.01));
    const along = bar.clone().sub(positionOf(upperArm)).normalize().lerp(DOWN, 0.35).normalize();
    const palm = new Vector3(0.12, 0, -1);
    palm.addScaledVector(along, -palm.dot(along)).normalize();
    const wrist = bar.addScaledVector(along, -0.088).addScaledVector(palm, -0.024);
    avatar.arms.right.reach(wrist, along, palm, amount, ELBOW);
    for (const { bone, closed } of fingers) bone.quaternion.slerp(closed, amount);
  }

  return {
    root,
    /** Where stickers go. */
    holder,
    /** Radians it is tipped back by. */
    lean: () => tip.rotation.x,
    /** 0 standing, 1 tipped onto two wheels. */
    get leaning() {
      return leaning;
    },
    update(dt: number, snap: boolean, { size, rolling, pace, holds, parked, now }: TrolleyState) {
      leaning = mix(leaning, rolling ? 1 : 0, snap ? 1 : 1 - Math.exp(-TIP_RATE * dt));
      root.visible = size > 0.01;
      if (!root.visible) return;
      const tipped = MathUtils.smoothstep(leaning, 0, 1);
      turned += (dt * pace * SPEED * leaning) / AXLE.y;
      for (const wheel of wheels.slice(0, ROLLING)) wheel.rotation.x = turned;
      root.position.set(
        mix(mix(STANDS.x, ROLLS.x, tipped), PARKS.x, parked),
        Math.sin(now * BUMPS.rate) * BUMPS.height * tipped,
        mix(mix(STANDS.z, ROLLS.z, tipped), PARKS.z, parked) + Math.sin(parked * Math.PI) * PARKS.curve
      );
      root.rotation.y = PARKS.turn * parked;
      root.scale.setScalar(size);
      tip.rotation.x = tipped * ROLLS.tip;
      root.updateMatrixWorld(true);
      const grip = holds * MathUtils.smoothstep(size, 0.6, 1);
      if (grip > 0.002) grab(grip);
    }
  };
}
