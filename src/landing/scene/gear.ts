// What he puts on. Each piece hangs on a bone and pops in on its own spring. Sections that load
// later add their pieces with `add`.
import { CapsuleGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Object3D } from 'three';
import { disposeTree } from '../dispose';
import { ease } from '../math';
import type { OutfitId } from '../outfits';
import type { Frame, Layer } from '../types';
import type { Avatar } from './avatar';
import { advance, spring, type Spring } from './spring';

/** Seconds from an outfit change to its first piece, and between pieces. */
const FIRST_PIECE = 0.15;
const NEXT_PIECE = 0.09;
const DROP = 0.12;
/** In the opening the headphones follow the scrolling, and his hands follow them. */
const HEADPHONES = { from: 0.3, to: 2, lift: [0.71, 0.77], lower: [0.8, 0.93], above: 0.34 } as const;

interface Piece {
  outfit: OutfitId;
  order: number;
  spring: Spring;
  show(amount: number): void;
}

/** Grows in while dropping the last few centimetres, or none. */
export function popIn(object: Object3D, drop = DROP) {
  return (amount: number) => {
    object.visible = amount > 0.01;
    object.scale.setScalar(Math.max(amount, 0.001));
    object.position.y = (1 - Math.min(amount, 1)) * drop;
  };
}

function beret() {
  const red = new MeshStandardMaterial({ color: '#D93A48', roughness: 0.95 });
  const crown = new Mesh(new SphereGeometry(0.17, 40, 24), red);
  crown.position.set(-0.02, 0.145, -0.12);
  crown.scale.set(1.04, 0.42, 1.02);
  crown.rotation.set(0.05, 0, 0.16);
  const stalk = new Mesh(new CapsuleGeometry(0.007, 0.025, 4, 8), red);
  stalk.position.set(-0.035, 0.228, -0.12);
  stalk.rotation.z = 0.2;
  crown.frustumCulled = stalk.frustumCulled = false;
  return new Group().add(crown, stalk);
}

export function createGear(avatar: Avatar) {
  const pieces: Piece[] = [];
  const hung: Object3D[] = [];
  let outfit: OutfitId | null = null;
  let sinceChange = 0;

  const add = (of: OutfitId, order: number, show: Piece['show']) => {
    show(0);
    pieces.push({ outfit: of, order, spring: spring(), show });
  };
  const hang = (bone: Parameters<Avatar['hang']>[0], object: Object3D) => {
    object.traverse((part) => (part.frustumCulled = false));
    const holder = avatar.hang(bone).add(object);
    hung.push(holder);
    return holder;
  };
  add(2, 0, popIn(hang('Head', beret())));

  return {
    add,
    hang,
    /** The suitcase, once it has loaded. Its origin is on the floor between the wheels */
    suitcase: null as { holder: Object3D; lean(): number } | null,
    addHeadphones(model: Object3D) {
      const holder = hang('Head', model);
      add(0, 0, (amount) => {
        const above = Math.max(0, 1 - amount);
        holder.visible = amount > 0.01;
        holder.position.y = HEADPHONES.above * above;
        // The cups are apart until they are over his ears
        holder.scale.set(1 + 0.22 * above, 1, 1).multiplyScalar(Math.max(0.001, Math.min(1, amount * 4)));
      });
    },
    update({ dt, snap, time, outfit: wanted }: Frame) {
      if (wanted !== outfit) {
        outfit = wanted;
        sinceChange = snap ? Infinity : 0; // or everything would leave and come back
      }
      sinceChange += dt;
      for (const piece of pieces) {
        const headphones = piece.outfit === 0 && outfit === 0;
        if (headphones && time > HEADPHONES.from && time < HEADPHONES.to) {
          piece.spring.value =
            0.25 * ease(time, ...HEADPHONES.lift) + 0.75 * ease(time, ...HEADPHONES.lower);
          piece.spring.speed = 0;
          piece.show(piece.spring.value);
          continue;
        }
        const due = snap || sinceChange > FIRST_PIECE + piece.order * NEXT_PIECE;
        piece.show(advance(piece.spring, piece.outfit === outfit && due ? 1 : 0, dt, snap));
      }
    },
    dispose: () => hung.forEach(disposeTree)
  } satisfies Layer & Record<string, unknown>;
}

export type Gear = ReturnType<typeof createGear>;
