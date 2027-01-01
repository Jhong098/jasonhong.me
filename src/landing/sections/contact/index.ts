// Contact: after the trip he parks the suitcase. On wide screens the camera goes close to the tags
// on its handle, which are the contact links, then out to him, the cat and the newest post. On tall
// screens it goes straight to him, and the links are stamps in the passport (traveller/passport.ts).
import { Group, Vector3 } from 'three';
import { CONTACT, ENDING, goodbyeTime } from '../../config/timeline';
import { disposeTree } from '../../dispose';
import { clamp, ease } from '../../math';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';
import './contact.css';
import { createTags } from './tags';
import { createWave } from './wave';

/** The handle on the suitcase, in metres from the floor between its wheels. */
const HANDLE = [0, 0.76, -0.01] as const;
/** In goodbyeTime. */
const GOODBYE = { cardFrom: 15.8, wavesFrom: 15.85, handUp: [15.7, 15.85] } as const;
/** A tag smaller than a finger does not open its link: pressing it goes back to the close-up. */
const TOUCH_SIZE = 44;
/** He is this wide on the screen for a click, as a share to either side. */
const HIM = { wide: 0.1, tall: 0.2, height: 0.7 };
const FASTEST_PUSH = 2;

export const create: CreateSection = async ({ avatar, gear, camera, page, calm, signal, prepare, scene }) => {
  const section = document.querySelector<HTMLElement>('.panel.contact')!;
  const links = [...section.querySelectorAll<HTMLAnchorElement>('nav a')];
  const card = section.querySelector<HTMLAnchorElement>('.card');
  const root = new Group();
  // Only wide screens have tags, so phones do not make them
  let tags: ReturnType<typeof createTags> | null = null;
  const wave = createWave(avatar, calm);
  const point = new Vector3();
  let waved = false;
  let late = 0;
  let tall = innerWidth < innerHeight;
  let scrolled = page.scrolled();

  function hangTags() {
    if (tags || tall) return;
    tags = createTags(links, calm, signal);
    tags.root.position.set(...HANDLE);
    root.add(tags.root);
  }
  hangTags();

  const closer = () => page.jump(ENDING.links, !calm);
  const tooSmall = (link: EventTarget | null) =>
    !tall && tags !== null && section.classList.contains('reachable') && tags.widthOf(link) < TOUCH_SIZE;
  for (const link of links) {
    link.addEventListener('click', (event) => {
      if (!tooSmall(link)) return;
      event.preventDefault();
      closer();
    }, { signal });
    link.addEventListener('focus', () => tooSmall(link) && closer(), { signal });
  }
  // The card only shows at the very end
  card?.addEventListener('focus', () => {
    if (!section.classList.contains('far')) page.jump(tall ? ENDING.links : ENDING.goodbye, !calm);
  }, { signal });
  addEventListener('click', ({ target, clientX }) => {
    if (late < GOODBYE.wavesFrom || !wave.done || (target as Element).closest?.('a, button, dialog')) return;
    const at = (point.set(0, HIM.height, 0).project(camera).x + 1) / 2;
    if (Math.abs(clientX / innerWidth - at) < (tall ? HIM.tall : HIM.wide)) wave.start();
  }, { signal });

  function sayGoodbye({ dt, snap }: Frame) {
    const here = late > GOODBYE.wavesFrom;
    if (!here) waved = false;
    else if (!waved) {
      waved = true;
      if (snap) wave.stop();
      else wave.start();
    }
    wave.update(dt, ease(late, ...GOODBYE.handUp));
  }

  section.classList.add('is-live');
  return {
    root,
    resize(viewport) {
      tall = viewport.tall;
      hangTags();
    },
    update(frame: Frame) {
      const { dt, snap, time, story, viewport } = frame;
      late = goodbyeTime(time, viewport.tall);
      sayGoodbye(frame);

      const { suitcase } = gear;
      if (suitcase && root.parent !== suitcase.holder) {
        suitcase.holder.add(root);
        prepare.objects(root, scene);
      }
      const reachable = !tall && time > ENDING.turns.to;
      const now = page.scrolled();
      const push = dt ? clamp((now - scrolled) / dt, -FASTEST_PUSH, FASTEST_PUSH) : 0;
      scrolled = now;
      root.visible = !tall && suitcase !== null;
      if (root.visible) {
        tags?.update(dt, snap, {
          turned: calm ? Number(time > ENDING.turns.from) : clamp((time - ENDING.turns.from) / (ENDING.turns.to - ENDING.turns.from), 0, 1),
          reachable,
          lean: suitcase!.lean(),
          push,
          camera,
          viewport
        });
      }
      section.classList.toggle('reachable', reachable && story.panel === CONTACT);
      section.classList.toggle('far', late > GOODBYE.cardFrom);
    },
    inspect: () => ({ raised: wave.raised, waving: !wave.done }),
    dispose() {
      section.classList.remove('is-live', 'reachable', 'far');
      for (const link of links) link.removeAttribute('style');
      disposeTree(root);
    }
  };
};
