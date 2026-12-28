// Engineer: seen through his own eyes, with his work history typing itself on the laptop.
import { Vector3 } from 'three';
import { createSeattle } from '../../backdrops/seattle';
import { OPTIONS } from '../../config/options';
import { disposeTree } from '../../dispose';
import { approach, ease, mix } from '../../math';
import { createGlass, type Box } from '../../render/glass';
import { popIn } from '../../scene/gear';
import { advance, spring } from '../../scene/spring';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';
import { createLaptop } from './laptop';
import { createMonitor } from './monitor';
import { createOpening } from './opening';
import { createReflection } from './reflection';
import { createWorkLog, logOpacity } from './worklog';

/** While the lid is open and in view. */
const ON_SCREEN = { from: 1.5, to: 5.12 };
const SIT_SPEED = { typing: 1, resting: 0.35 };
/** How the code in his glasses scrolls: as he sits down, while he types, and otherwise. */
const CODE_SPEED = { opening: 1, typing: 4, resting: 0.15 };
const GLASS_LIGHT = { angle: -2.2, follows: 0.55 };
const FINGERS = ['Index1', 'Middle1', 'Ring1', 'Pinky1'].flatMap((finger) => [
  `Left${finger}`,
  `Right${finger}`
]);

const plainPanels = () =>
  matchMedia('(prefers-reduced-transparency: reduce)').matches ||
  matchMedia('(prefers-contrast: more)').matches;

export const create: CreateSection = async (context) => {
  const { avatar, camera, compositor, page, calm } = context;
  const section = document.querySelector<HTMLElement>('.panel.engineer')!;
  const { root, lid } = createLaptop();
  const seattle = OPTIONS.seattleBackdrop ? await createSeattle(calm) : null;
  if (seattle) await compositor.addBackdrop(0, seattle);

  avatar.body.add(root);
  const showLaptop = popIn(root, 0);
  const laptop = spring();
  const opening = createOpening(avatar, lid);
  const reflection = createReflection(avatar, calm);
  const log = createWorkLog(section, page, calm);
  const monitorElement = section.querySelector<HTMLElement>('.monitor')!;
  const monitor = createMonitor(monitorElement, lid, camera);
  const glass = plainPanels() ? null : createGlass(compositor.grain);
  if (glass) compositor.setOverlay(glass);
  const fingers = FINGERS.map((name) => avatar.model.getObjectByName(name)!);
  const lap = new Vector3();
  const lens: Box = { x: 0, y: 0, width: 0, height: 0 };

  function keysOnScreen({ width, height }: Frame['viewport']) {
    lap.set(0, 0.42, 0.42).applyMatrix4(avatar.body.matrixWorld).project(camera);
    return { x: ((lap.x + 1) / 2) * width, y: ((1 - lap.y) / 2) * height, width: width * 0.07 };
  }

  function placeLog({ dt, snap, time, pointer, viewport, quality }: Frame) {
    glass?.hide();
    const onScreen = time > ON_SCREEN.from && time < ON_SCREEN.to;
    const opacity = onScreen ? logOpacity(time, calm) : 0;
    monitorElement.style.opacity = String(opacity);
    if (!onScreen) return;
    const sheet = monitor.place(viewport);
    const withGlass = Boolean(glass && quality.glass);
    log.element.classList.toggle('glass', withGlass);
    if (!glass || !withGlass) return;
    const open = log.openTab();
    const share = snap || lens.width < 2 ? 1 : approach(11, dt);
    for (const side of ['x', 'y', 'width', 'height'] as const) {
      lens[side] = mix(lens[side], open?.[side] ?? 0, share);
    }
    glass.show(
      opacity * Number(getComputedStyle(section).opacity),
      monitor.toScreen,
      sheet,
      lens,
      GLASS_LIGHT.angle + (calm ? 0 : pointer.x * GLASS_LIGHT.follows)
    );
  }

  return {
    root,
    inspect: () => ({ city: seattle?.uniforms.uCityPan.value.map(({ x, y }) => [x, y]) }),
    resize: log.resize,
    update(frame: Frame) {
      const { dt, now, snap, time, story, visitor, viewport } = frame;
      showLaptop(advance(laptop, story.pose === 'sit' ? 1 : 0, dt, snap));
      log.update(frame, keysOnScreen(viewport));
      avatar.setSitSpeed(log.typing ? SIT_SPEED.typing : SIT_SPEED.resting);
      if (log.typing) {
        fingers.forEach((finger, i) =>
          finger.rotateX(Math.max(0, Math.sin(now * (17 + i * 1.7) + i * 2.1)) * 0.2)
        );
      }
      opening.update(frame);
      reflection.update(
        dt,
        snap,
        (story.pose === 'sit' && opening.lit) || (story.hero && visitor.picked && visitor.chosen === 0),
        time < 1.2 ? CODE_SPEED.opening : log.typing ? CODE_SPEED.typing : CODE_SPEED.resting
      );
      root.updateWorldMatrix(true, true);
      placeLog(frame);
      // Once we look through his eyes, the view turns around the middle of the screen
      seattle?.update(camera, now, mix(frame.centre, 0.5, ease(time, 1.26, 1.78)), time);
    },
    dispose() {
      log.dispose();
      reflection.dispose();
      monitorElement.removeAttribute('style');
      disposeTree(root);
    }
  };
};
