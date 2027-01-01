// The big easel in front of him, and up to two small ones that hold the other pictures.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { clamp, ease } from '../../math';
import { BOARD_HEIGHT } from './board';

/** Middle of the big canvas, and how far it leans back in radians. He stands at 0, 0. */
export const EASEL = { y: 1.24, z: 0.58, tilt: 0.21 };
/** The small easels wait this far below their place, and rise when pointed at. */
const HIDDEN_BELOW = 1.1;
const HOVER = { stiffness: 170, damping: 17, grows: 0.07 };

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Where a small easel stands: middle of its canvas, size, and the way it moves when pointed at. */
export interface Spot3D {
  position: Vector3;
  size: number;
  out: Vector3;
  yaw: number;
}

function buildFrame(wood: MeshStandardMaterial) {
  const dark = new MeshStandardMaterial({ color: '#8A5C34', roughness: 0.8 });
  const frame = new Group();
  const bar = (from: Vector3, to: Vector3, width: number, depth: number, of = wood) => {
    const mesh = new Mesh(new BoxGeometry(width, from.distanceTo(to), depth), of);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), to.clone().sub(from).normalize());
    frame.add(mesh);
  };
  // The front legs lean back with the canvas. `behind`: metres behind its surface
  const at = (x: number, y: number, behind = 0.035) =>
    v(x, y, EASEL.z + (y - EASEL.y) * Math.tan(EASEL.tilt) + behind);
  const ledge = EASEL.y - (BOARD_HEIGHT / 2) * Math.cos(EASEL.tilt) - 0.014;
  const top = EASEL.y + BOARD_HEIGHT / 2;
  bar(at(-0.27, 0), at(-0.035, 1.7), 0.032, 0.022);
  bar(at(0.27, 0), at(0.035, 1.7), 0.032, 0.022);
  bar(at(0, 0.5), at(0, 1.78), 0.03, 0.02, dark);
  bar(at(-0.2, 0.52), at(0.2, 0.52), 0.03, 0.02);
  bar(at(0, 1.55, 0.05), v(0, 0, 1.05), 0.03, 0.022, dark);
  bar(at(-0.24, ledge, 0.01), at(0.24, ledge, 0.01), 0.026, 0.07);
  bar(at(0, top, 0.012), at(0, top + 0.05, 0.012), 0.06, 0.05, dark);
  return frame;
}

/** Holds a canvas: its middle, turned towards him. */
function createHolder(z: number) {
  const holder = new Object3D();
  holder.position.set(0, EASEL.y, z);
  holder.rotation.set(-EASEL.tilt, Math.PI, 0, 'YXZ');
  return holder;
}

export function createEasels(wood: MeshStandardMaterial, small: number) {
  const root = new Group();
  const frame = buildFrame(wood);
  const big = createHolder(EASEL.z);
  root.add(frame, big);
  root.visible = false;
  const sides = Array.from({ length: small }, () => {
    const group = new Group();
    const copy = frame.clone();
    copy.position.z = -EASEL.z;
    const holder = createHolder(0);
    group.add(copy, holder);
    group.visible = false;
    root.add(group);
    return { group, holder, spot: undefined as Spot3D | undefined, raised: 0, speed: 0 };
  });

  return {
    root,
    /** Where a canvas goes: 0 is the big easel */
    holders: [big, ...sides.map(({ holder }) => holder)],
    isUp: (place: number) => place === 0 || sides[place - 1].group.visible,
    /** Puts the small easels where they should appear on this screen. */
    arrange(spots: Spot3D[]) {
      sides.forEach((side, i) => (side.spot = spots[i]));
    },
    /** `legs`: 0 folded away to 1 standing. `eyes`: 1 once we look through his eyes. */
    update(dt: number, legs: number, eyes: number, pointedAt: number, still: boolean) {
      root.visible = legs > 0.01;
      frame.scale.y = Math.max(0.001, legs * (1 + 0.12 * Math.sin(legs * Math.PI)));
      const risen = ease(eyes, 0.8, 1);
      sides.forEach((side, i) => {
        const { group, spot } = side;
        const target = Number(pointedAt === i + 1);
        if (still) Object.assign(side, { raised: target, speed: 0 });
        else {
          for (let step = 0; step < 2; step++) {
            side.speed += ((target - side.raised) * HOVER.stiffness - side.speed * HOVER.damping) * (dt / 2);
            side.raised = clamp(side.raised + side.speed * (dt / 2), -1, 2);
          }
        }
        group.visible = risen > 0.01 && Boolean(spot);
        if (!group.visible || !spot) return;
        group.scale.setScalar(spot.size * (1 + HOVER.grows * side.raised));
        group.position.copy(spot.position).addScaledVector(spot.out, side.raised);
        group.position.y -= EASEL.y * group.scale.y + (1 - risen) * HIDDEN_BELOW;
        group.rotation.y = spot.yaw;
      });
      root.updateMatrixWorld(true);
    }
  };
}
