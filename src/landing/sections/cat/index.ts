// Cat: a cat sits beside him in a cafe. He strokes it, and it plays with a ball of yarn. The
// feather, the mouse and the yarn can be clicked. On the first screen the cat sits on his shoulder
// when Cat lover is tried on.
import { Box3, Group, Plane, Vector3 } from 'three';
import { createCafe } from '../../backdrops/cafe';
import { EYES } from '../../config/stage';
import { disposeTree } from '../../dispose';
import { ease, mix } from '../../math';
import catUrl from '../../models/cat.glb?url';
import { floorShadow } from '../../scene/avatar';
import { screenRay } from '../../scene/screen-ray';
import { advance, spring } from '../../scene/spring';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';
import './cat.css';
import { createPetting } from './petting';
import { createPuppet } from './puppet';
import { createYarn } from './yarn';

const CAT = 1;
const SHOULDER = { x: 0.36, y: 0.8, z: 0.1, turn: -0.3 };
const FLOOR = { x: 0.54, y: 0, z: 0.1 };
/** Between him and the suitcase, for the goodbye */
const GOODBYE = { from: 13, x: 0.37, y: 0, z: 0.26, turn: 0.12 };
/** The cat turns to the camera as we leave his eyes, and to the yarn once it rolls. */
const TURNS = { from: 5.5, to: 5.95, before: -0.95, after: -0.1, toYarn: 0.12 };
const LOOKS_AT_HIM_UNTIL = 5.75;
const SHADOW_SIZE = 0.42;
const BODY = new Box3(new Vector3(-0.14, 0, -0.16), new Vector3(0.14, 0.42, 0.16));
/** On the floor in front of the paw, and one ball further. */
const PAW = new Vector3(0.57, 0, 0.3);
const PAW_EDGE = new Vector3(0.625, 0, 0.3);
/** The yarn rolls in this plane. */
const YARN_PLANE = new Plane(new Vector3(0, 0, 1), -0.34);
/** He reaches for the cat as we leave his eyes, and keeps his hand there when the page stops. */
const FIRST_STROKE = { from: 5.45, to: 5.9, keeps: 0.8 };
const HAND_FREE_AFTER = 0.3;
const ROOM_APPEARS = { from: 5.7, to: 5.86 };
const DIMS = { from: 5.8, to: 5.95 };
const PLAY = [
  ['yarn', 'Play with the cat'],
  ['feather', 'Swing the feather'],
  ['mouse', 'Wind up the mouse']
] as const;
type Toy = (typeof PLAY)[number][0];

export const create: CreateSection = async (context) => {
  const { avatar, camera, compositor, renderer, calm, signal, load, prepare } = context;
  const { scene: model } = await load(catUrl);
  const cat = new Group();
  const shadow = floorShadow();
  shadow.scale.set(SHADOW_SIZE, SHADOW_SIZE, 1);
  shadow.position.y = 0.002;
  cat.add(model, shadow);
  const puppet = createPuppet(model);
  const petting = createPetting(avatar.arms.left, cat, model, puppet.bones);
  const pop = spring();
  const yarn = createYarn(calm, puppet.swipe);
  const cafe = createCafe(renderer, camera, calm);
  await compositor.addBackdrop(CAT, cafe);
  prepare.objects(cafe.scene, cafe.scene);

  const section = document.querySelector<HTMLElement>('.panel.cat')!;
  const play = (toy: Toy) => (toy === 'yarn' ? yarn.rollBack() : cafe.play(toy));
  const buttons = PLAY.map(([toy, label]) => {
    const button = document.createElement('button');
    button.className = 'sr';
    button.textContent = label;
    button.addEventListener('click', () => play(toy));
    return button;
  });
  section.append(...buttons);

  let shown = false;
  let radius = 30;
  const point = new Vector3();

  /** What a click at this point of the screen would play with. */
  function toyAt(clientX: number, clientY: number): Toy | null {
    if (!shown) return null;
    if (Math.hypot(clientX - yarn.ball.x, clientY - yarn.ball.y) < radius * 1.4) return 'yarn';
    const x = (clientX / innerWidth) * 2 - 1;
    const y = (clientY / innerHeight) * 2 - 1;
    const ray = screenRay(camera, x, y);
    cat.updateMatrixWorld();
    if (ray.applyMatrix4(cat.matrixWorld.clone().invert()).intersectBox(BODY, point)) return 'yarn';
    return cafe.toyAt(x, y);
  }
  const root = document.documentElement;
  const showHand = ({ clientX, clientY }: PointerEvent) =>
    root.classList.toggle('can-play', toyAt(clientX, clientY) !== null);
  addEventListener('pointermove', showHand, { signal, passive: true });
  addEventListener(
    'click',
    ({ target, clientX, clientY }) => {
      if ((target as Element).closest?.('button, a, dialog')) return;
      const toy = toyAt(clientX, clientY);
      if (toy) play(toy);
    },
    { signal }
  );

  let sinceLounge = 0;
  let sinceWait = 0;

  function place({ dt, snap, time, story, calm, outfit }: Frame) {
    const near = story.hero || time < 1;
    const last = !near && time > GOODBYE.from;
    const { x, y, z } = near ? SHOULDER : last ? GOODBYE : FLOOR;
    cat.position.set(x, y, z);
    const turned = calm ? 1 : ease(time, TURNS.from, TURNS.to);
    cat.rotation.y = near || last
      ? (near ? SHOULDER : GOODBYE).turn
      : mix(mix(TURNS.before, TURNS.after, turned), TURNS.toYarn, yarn.watched);
    shadow.visible = !near;
    const size = advance(pop, (story.hero ? outfit === CAT : story.cat) ? 1 : 0, dt, snap);
    cat.visible = size > 0.01;
    cat.scale.setScalar(Math.max(size, 0.001));
  }

  function rollYarn({ dt, viewport }: Frame) {
    const { width, height } = viewport;
    const toPixels = (from: Vector3) => {
      point.copy(from).project(camera);
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    };
    const paw = toPixels(PAW);
    radius = toPixels(PAW_EDGE).x - paw.x;
    const shelf = cafe.shelf();
    yarn.update(dt, shown, {
      paw,
      shelf: { x: Math.min(shelf.x * width, width - radius - 6), y: shelf.y * height - radius },
      radius,
      cell: cafe.cell,
      width,
      height
    });
  }

  /** What the cat looks at, in its own space, and how much it cares. */
  function interest({ now, time, story, cursor, viewport }: Frame) {
    if (yarn.rolling) {
      const { x, y } = yarn.ball;
      const ray = screenRay(camera, (x / viewport.width) * 2 - 1, (y / viewport.height) * 2 - 1);
      const resting = yarn.phase === 'rest';
      const bored = resting && now % 9 > 4;
      const excited = resting ? 0.25 : 1;
      if (!ray.intersectPlane(YARN_PLANE, point)) return { look: null, excited: 0 };
      return { look: bored ? null : cat.worldToLocal(point), excited };
    }
    if (!story.hero && time < LOOKS_AT_HIM_UNTIL) {
      return { look: cat.worldToLocal(point.set(...EYES)), excited: 0 };
    }
    if (story.hero && (cursor.x || cursor.y)) {
      return {
        look: point.set((cursor.x / 2 - 0.22) * 1.3, ((1 - cursor.y) / 2) * 0.75, 0.7),
        excited: 0
      };
    }
    return { look: null, excited: 0 };
  }

  return {
    root: cat,
    resize: (viewport) => cafe.resize(viewport),
    update(frame: Frame) {
      const { dt, snap, time, story } = frame;
      const still = calm ? 0 : dt;
      shown = story.panel === CAT;
      if (!shown) root.classList.remove('can-play');
      place(frame);
      rollYarn(frame);
      avatar.watching = yarn.watched;
      cat.updateMatrixWorld(true);
      if (cat.visible) {
        const { look, excited } = interest(frame);
        const { amount, press } = petting;
        puppet.update(still, {
          look: amount > 0.3 ? null : look,
          excited: excited * (1 - amount),
          petted: amount,
          press,
          eyes: calm ? 1 : mix(0.15, 1, ease(time, 5.8, 6))
        });
      }

      sinceLounge = story.pose !== 'lounge' ? 0 : snap ? Infinity : sinceLounge + dt;
      sinceWait = yarn.phase === 'wait' ? sinceWait + dt : 0;
      const wanted =
        yarn.wantsStrokes ||
        (time > FIRST_STROKE.from && time < FIRST_STROKE.to) ||
        (sinceWait < FIRST_STROKE.keeps && petting.amount > 0.3);
      const free = story.pose === 'lounge' && (snap || sinceLounge > HAND_FREE_AFTER);
      petting.update(dt, wanted && free, calm, snap);

      if (story.backdrop === CAT || compositor.leaving(CAT)) {
        cafe.draw(
          dt,
          calm ? 1 : ease(time, ROOM_APPEARS.from, ROOM_APPEARS.to),
          frame.viewport.tall ? (calm ? 1 : ease(time, DIMS.from, DIMS.to)) : 0
        );
      }
    },
    inspect: () => ({
      yarn: yarn.phase,
      stroking: petting.amount,
      places: {
        ...cafe.toyPlaces(),
        yarn: { x: yarn.ball.x / innerWidth, y: yarn.ball.y / innerHeight }
      }
    }),
    dispose() {
      yarn.dispose();
      buttons.forEach((button) => button.remove());
      root.classList.remove('can-play');
      avatar.watching = null;
      disposeTree(cat);
    }
  };
};
