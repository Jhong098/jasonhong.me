// Engineer: seen through his own eyes, with his work history typing itself on the laptop.
import { createSeattle } from '../../backdrops/seattle';
import { OPTIONS } from '../../config/options';
import { disposeTree } from '../../dispose';
import { ease, mix } from '../../math';
import { popIn } from '../../scene/gear';
import { advance, spring } from '../../scene/spring';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';
import { createDesktop, screenOpacity } from './desktop';
import { createLaptop } from './laptop';
import { createMonitor } from './monitor';
import { createOpening } from './opening';
import { createReflection } from './reflection';

/** While the lid is open and in view. */
const ON_SCREEN = { from: 1.5, to: 5.12 };
const SIT_SPEED = { typing: 1, resting: 0.35 };
/** How the code in his glasses scrolls: as he sits down, while he types, and otherwise. */
const CODE_SPEED = { opening: 1, typing: 4, resting: 0.15 };
const FINGERS = ['Index1', 'Middle1', 'Ring1', 'Pinky1'].flatMap((finger) => [
  `Left${finger}`,
  `Right${finger}`
]);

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
  const desktop = createDesktop(section, page, calm);
  const monitorElement = section.querySelector<HTMLElement>('.monitor')!;
  const monitor = createMonitor(monitorElement, lid, camera);
  const fingers = FINGERS.map((name) => avatar.model.getObjectByName(name)!);

  function placeScreen({ time, viewport }: Frame) {
    const onScreen = time > ON_SCREEN.from && time < ON_SCREEN.to;
    monitorElement.style.opacity = String(onScreen ? screenOpacity(time, calm) : 0);
    if (onScreen) monitor.place(viewport);
  }

  return {
    root,
    inspect: () => ({
      ...desktop.inspect(),
      city: seattle?.uniforms.uCityPan.value.map(({ x, y }) => [x, y])
    }),
    resize: desktop.resize,
    update(frame: Frame) {
      const { dt, now, snap, time, story, visitor } = frame;
      showLaptop(advance(laptop, story.pose === 'sit' ? 1 : 0, dt, snap));
      desktop.update(frame);
      avatar.setSitSpeed(desktop.typing ? SIT_SPEED.typing : SIT_SPEED.resting);
      if (desktop.typing) {
        fingers.forEach((finger, i) =>
          finger.rotateX(Math.max(0, Math.sin(now * (17 + i * 1.7) + i * 2.1)) * 0.2)
        );
      }
      opening.update(frame);
      reflection.update(
        dt,
        snap,
        (story.pose === 'sit' && opening.lit) || (story.hero && visitor.picked && visitor.chosen === 0),
        time < 1.2 ? CODE_SPEED.opening : desktop.typing ? CODE_SPEED.typing : CODE_SPEED.resting
      );
      root.updateWorldMatrix(true, true);
      placeScreen(frame);
      // Once we look through his eyes, the view turns around the middle of the screen
      seattle?.update(camera, mix(frame.centre, 0.5, ease(time, 1.26, 1.78)), time);
    },
    dispose() {
      desktop.dispose();
      reflection.dispose();
      monitorElement.removeAttribute('style');
      disposeTree(root);
    }
  };
};
