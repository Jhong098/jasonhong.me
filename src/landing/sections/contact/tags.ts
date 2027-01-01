// Leather luggage tags on the suitcase's handle, one for each contact link. They hang with their
// plain backs out until the end of the trip, then turn round to show their cards. The links of the
// page lie over them, so they can be pressed, focused and read aloud like any link.
import {
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
  type BufferGeometry,
  type Camera,
  type Material
} from 'three';
import { iconFor } from '../../link-icons';
import { clamp } from '../../math';
import type { Viewport } from '../../types';
import {
  bodyShape, buckle, card, CARD, EYELET, frameShape, grain, rings, stitches, strap, TAG, thread
} from './leather';
import { placesFor } from './places';

/** Leather and thread of each tag, in the order of the links. */
const LEATHER = [
  ['#B8323F', '#F3D9B8'],
  ['#24408F', '#E9DCC0'],
  ['#1F5F45', '#E9DCC0'],
  ['#C98A2B', '#FFF3D6'],
  ['#5B3A8C', '#E9DCC0'],
  ['#7A4A2A', '#F3D9B8']
];
const BRASS = { color: '#d9c08a', metalness: 1, roughness: 0.28, envMapIntensity: 2.2 };
/** How each one hangs when nothing moves, in radians, so they are not in line. */
const HANGS = { roll: [-0.03, 0.022, 0.016, -0.026], turn: [-0.07, 0.09, 0.05, -0.06] };
/** Each a spring: how stiff, and how fast it settles. `held`: under the pointer. */
const SPRINGS = {
  roll: { stiffness: 46, damping: 2.2, held: 11 },
  turn: { stiffness: 26, damping: 2.6, held: 10 },
  swing: { stiffness: 52, damping: 3.2 },
  size: { stiffness: 240, damping: 19 }
};
/** They hang against the suitcase, so they only swing outwards. */
const MOST_INWARDS = 0.01;
const HELD_SIZE = 1.04;
/** What focusing and pressing one does to it. */
const NUDGE = { focus: -0.3, press: -1.3 };
/** While they turn round, the short ones lean out to make room for the long ones behind them. */
const LEANS = { short: 1.35, long: 0.8, tilt: 0.32 };

interface Move {
  /** 0 with their backs to us, 1 turned round */
  turned: number;
  /** The links can be used, so they have to be in place */
  reachable: boolean;
  /** Radians the suitcase leans back; they hang straight down */
  lean: number;
  /** Speed of the scrolling, which makes them swing */
  push: number;
  camera: Camera;
  viewport: Viewport;
}

export function createTags(links: HTMLAnchorElement[], calm: boolean, signal: AbortSignal) {
  const root = new Group();
  const places = placesFor(links.length);
  const leatherGrain = grain();
  const brass = new MeshStandardMaterial(BRASS);
  const glass = new MeshStandardMaterial({
    color: '#000', roughness: 0.06, transparent: true, opacity: 0.05, envMapIntensity: 4, depthWrite: false
  });
  const shapes = {
    body: bodyShape(), frame: frameShape(), rings: rings(), buckle: buckle(), thread: thread(),
    card: new PlaneGeometry(CARD.width, CARD.height)
  };
  const sewing = stitches();
  const point = new Vector3();
  let seconds = 0;

  const mesh = (parent: Group, shape: BufferGeometry, material: Material, y = 0, z = 0) => {
    const made = new Mesh(shape, material);
    made.position.set(0, y, z);
    made.frustumCulled = false;
    parent.add(made);
    return made;
  };

  /** Front and back in one. */
  function seams(color: string) {
    const made = new InstancedMesh(
      shapes.thread, new MeshStandardMaterial({ color, roughness: 0.8 }), sewing.length * 2
    );
    const one = new Object3D();
    sewing.forEach(({ x, y, turn }, i) => {
      one.rotation.z = turn;
      [0.0112, -0.0036].forEach((z, side) => {
        one.position.set(x, y, z);
        one.updateMatrix();
        made.setMatrixAt(i * 2 + side, one.matrix);
      });
    });
    made.frustumCulled = false;
    return made;
  }

  const tags = links.map((link, i) => {
    const place = places[i];
    const [color, sewn] = LEATHER[i % LEATHER.length];
    const leather = new MeshStandardMaterial({ color, roughness: 0.62, bumpMap: leatherGrain, bumpScale: 1.6 });
    const edges = leather.clone();
    edges.color.multiplyScalar(0.82);
    edges.side = DoubleSide;

    const [hang, turn, tag, face] = [new Group(), new Group(), new Group(), new Group()];
    mesh(tag, shapes.body, leather);
    mesh(tag, shapes.rings, brass);
    tag.add(seams(sewn), face);
    mesh(face, shapes.frame, edges, CARD.y, 0.0105);
    const print = card(link.textContent!.trim(), iconFor(link.getAttribute('href')!), 23 + i);
    mesh(face, shapes.card, new MeshStandardMaterial({ roughness: 0.85, map: print }), CARD.y, 0.0108);
    mesh(face, shapes.card, glass, CARD.y, 0.0122);

    mesh(turn, strap(place.below, place.front, place.inwards), edges);
    const clasp = mesh(turn, shapes.buckle, brass, -place.below * 0.67, place.front + 0.0095);
    clasp.position.x = place.inwards * 0.33;
    clasp.rotation.z = Math.PI / 4;
    tag.position.set(0, -place.below - EYELET * TAG.scale, place.front);
    turn.add(tag);
    hang.add(turn);
    hang.position.x = place.across;
    root.add(hang);

    const still = () => ({ at: 0, speed: 0 });
    const state = {
      link, place, hang, turn, tag, face, held: false,
      /** Width on the screen, in pixels */
      width: 0,
      roll: still(), sway: still(), swing: still(), size: { at: 1, speed: 0 }
    };
    const nudge = (speed: number) => calm || (state.swing.speed += speed);
    const on = (type: string, listener: (event: Event) => void) =>
      link.addEventListener(type, listener, { signal });
    // Under the pointer it turns to face you and holds still, so it is easy to press
    on('pointerenter', (event) => (state.held = (event as PointerEvent).pointerType === 'mouse'));
    on('pointerleave', () => (state.held = false));
    on('focus', () => {
      state.held = link.matches(':focus-visible');
      nudge(NUDGE.focus);
    });
    on('blur', () => (state.held = false));
    on('pointerdown', () => nudge(NUDGE.press));
    return state;
  });
  type Tag = (typeof tags)[number];

  function step(
    value: { at: number; speed: number }, goal: number,
    { stiffness, damping }: { stiffness: number; damping: number }, dt: number
  ) {
    value.speed += ((goal - value.at) * stiffness - value.speed * damping) * dt;
    value.at += value.speed * dt;
  }

  function move(tag: Tag, i: number, dt: number, snap: boolean, push: number) {
    const { held, roll, sway, swing, size } = tag;
    const rests = { roll: HANGS.roll[i % 4], turn: HANGS.turn[i % 4] };
    const breeze = calm || held ? 0 : 1;
    const wanted = {
      roll: rests.roll + breeze * Math.sin(seconds * 1.15 + i * 1.7) * 0.008 + (held ? 0 : push * 0.03),
      turn: held ? 0 : rests.turn + breeze * Math.sin(seconds * 0.8 + i * 2.3) * 0.05,
      size: held ? HELD_SIZE : 1
    };
    if (snap || calm) {
      Object.assign(roll, { at: wanted.roll, speed: 0 });
      Object.assign(sway, { at: wanted.turn, speed: 0 });
      Object.assign(swing, { at: 0, speed: 0 });
      Object.assign(size, { at: wanted.size, speed: 0 });
      return;
    }
    const settling = ({ stiffness, damping, held: still }: typeof SPRINGS.roll) =>
      ({ stiffness, damping: held ? still : damping });
    for (let n = 0; n < 3; n++) {
      step(roll, wanted.roll, settling(SPRINGS.roll), dt / 3);
      step(sway, wanted.turn, settling(SPRINGS.turn), dt / 3);
      step(swing, 0, SPRINGS.swing, dt / 3);
      step(size, wanted.size, SPRINGS.size, dt / 3);
      if (swing.at > MOST_INWARDS) {
        swing.at = MOST_INWARDS;
        swing.speed *= -0.3;
      }
    }
  }

  function pose({ place, hang, turn, tag, face, roll, sway, swing, size }: Tag, turned: number, lean: number) {
    // One after another, the long ones first
    const share = clamp(turned * 1.75 - place.turn / links.length, 0, 1);
    const round = share * share * (3 - 2 * share);
    const room = place.short
      ? LEANS.short * Math.min(1, turned * 5, (1 - turned) * 5)
      : LEANS.long * Math.sin(round * Math.PI);
    face.visible = round > 0;
    tag.rotation.y = (1 - round) * Math.PI * (place.across > 0 ? -1 : 1);
    hang.rotation.set(swing.at - lean - room * LEANS.tilt, 0, roll.at);
    turn.rotation.y = sway.at;
    tag.scale.setScalar(TAG.scale * size.at);
  }

  /** Lays the link over its tag. */
  function cover(tag: Tag, camera: Camera, { width, height }: Viewport) {
    const toScreen = (y: number) => {
      tag.tag.localToWorld(point.set(0, y, 0)).project(camera);
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    };
    tag.tag.updateWorldMatrix(true, false);
    const middle = toScreen(0);
    const top = toScreen(TAG.height / 2);
    const halfHeight = Math.hypot(top.x - middle.x, top.y - middle.y);
    const halfWidth = (halfHeight * TAG.width) / TAG.height;
    tag.width = halfWidth * 2;
    Object.assign(tag.link.style, {
      width: `${tag.width.toFixed(1)}px`,
      height: `${(halfHeight * 2).toFixed(1)}px`,
      transform:
        `translate(${(middle.x - halfWidth).toFixed(1)}px, ${(middle.y - halfHeight).toFixed(1)}px) ` +
        `rotate(${(-tag.roll.at).toFixed(3)}rad)`
    });
  }

  return {
    root,
    /** Width of a link on the screen, in pixels. */
    widthOf: (link: EventTarget | null) => tags.find((tag) => tag.link === link)?.width ?? 0,
    update(dt: number, snap: boolean, { turned, reachable, lean, push, camera, viewport }: Move) {
      seconds += dt;
      tags.forEach((tag, i) => {
        move(tag, i, dt, snap, push);
        pose(tag, turned, lean);
        if (reachable) cover(tag, camera, viewport);
      });
    }
  };
}
