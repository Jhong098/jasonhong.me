// Painter: an easel unfolds in front of him and we look through his eyes. The visitor paints with
// his hand; the other pictures wait on small easels.
import { Group } from 'three';
import { createAtelier } from '../../backdrops/atelier';
import { finePixelSize } from '../../backdrops/pixels';
import { disposeTree } from '../../dispose';
import { ease } from '../../math';
import { isImage } from '../../render/prepare';
import { screenRay } from '../../scene/screen-ray';
import type { Frame, Viewport } from '../../types';
import type { CreateSection } from '../types';
import type { Spot } from './brushwork';
import { BOARD_HEIGHT } from './board';
import './painter.css';
import { readPictures } from './pictures';
import { createStudio, type Steps } from './studio';
import { createCanvasView, lookShares, smallEasels } from './view';
import { createViewer } from './viewer';

const PAINTER = 2;
/** On the timeline: appears from, in place at, starts to go, gone. */
const SHOWS = { from: 7.25, to: 10.65 };
const LEGS = [7.4, 7.68, 10.4, 10.58] as const;
const CANVAS = [7.66, 7.9, 10.36, 10.5] as const;
const PALETTE = [7.6, 7.85, 10.12, 10.3] as const;
const EYES = [8.25, 8.6, 10.06, 10.2] as const;
/** Reduced motion shows everything in place between these. */
const STILL = { from: 7.4, to: 10.4 };
/** From this share on we look through his eyes, so the canvas can be used. */
const AT_EASEL = 0.97;

const button = (label: string, name = '') => {
  const made = document.createElement('button');
  made.className = name;
  made.textContent = label;
  return made;
};

export const create: CreateSection = async (context) => {
  const { avatar, view, camera, compositor, calm, signal, prepare, wake } = context;
  const section = document.querySelector<HTMLElement>('.panel.painter')!;
  const pictures = readPictures(section);
  const widest = BOARD_HEIGHT * Math.max(...pictures.map(({ aspect }) => aspect));
  const studio = createStudio(avatar, pictures, calm);
  const root = new Group();
  root.add(studio.root, studio.palette);

  const atelier = await createAtelier(calm);
  await compositor.addBackdrop(PAINTER, atelier);

  let atEasel = false;
  let viewport: Viewport;
  const viewer = createViewer(pictures, calm, (index) => {
    const board = studio.boards[index];
    return atEasel && board === studio.current ? boxOf(board) : null;
  });
  const boxOf = (board: (typeof studio.boards)[number]) =>
    studio.boxOf(board, camera, viewport.width, viewport.height);

  // --- buttons: always there for the keyboard; the ones over the small easels are see-through
  const finish = button('Finish it', 'finish');
  const closer = pictures.map(({ name }, i) => {
    const made = button(`Look closer: ${name}`, 'sr');
    made.addEventListener('click', () => viewer.show(i));
    return made;
  });
  const choose = document.createElement('div');
  choose.className = 'choose';
  choose.setAttribute('role', 'group');
  choose.setAttribute('aria-label', calm ? 'Choose a picture' : 'Choose a picture to paint');
  const choices = pictures.map(({ name }, i) => {
    const board = studio.boards[i];
    const made = button('');
    made.setAttribute('aria-label', name);
    made.addEventListener('click', () => {
      studio.pick(board);
      label();
      // This button is now out of sight, so the keyboard goes on from the next one
      if (made.matches(':focus-visible')) (calm ? closer[i] : finish).focus({ preventScroll: true });
    });
    const point = (on: boolean) => (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === 'touch') return;
      if (on) studio.pointedAt = board;
      else if (studio.pointedAt === board) studio.pointedAt = null;
    };
    for (const type of ['pointerenter', 'focus']) made.addEventListener(type, point(true));
    for (const type of ['pointerleave', 'blur']) made.addEventListener(type, point(false));
    return made;
  });
  if (pictures.length > 1) choose.append(...choices);
  finish.addEventListener('click', () => {
    if (studio.current.finished === 1) studio.current.restart();
    else studio.current.finishing = true;
    label();
  });
  section.append(...closer, ...(calm ? [] : [finish]), choose);
  section.classList.add('has-easel');

  let labelled: unknown;
  function label() {
    const { current } = studio;
    const now = `${studio.boards.indexOf(current)} ${current.finished === 1}`;
    if (now === labelled) return;
    labelled = now;
    const index = studio.boards.indexOf(current);
    choices.forEach((made, i) => made.setAttribute('aria-pressed', String(i === index)));
    finish.textContent = current.finished === 1 ? 'Start over' : 'Finish it';
    // For those who cannot paint: out of sight until the keyboard or a screen reader gets there
    finish.classList.toggle('sr', current.finished < 1);
    compositor.setColour(PAINTER, pictures[index].wall);
  }
  label();

  // --- pointer
  const page = document.documentElement;
  const spotAt = (clientX: number, clientY: number): Spot | null =>
    atEasel
      ? studio.spotUnder(screenRay(camera, (clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1))
      : null;
  const onControl = (target: EventTarget | null) =>
    Boolean((target as Element | null)?.closest?.('button, a, dialog'));
  addEventListener(
    'click',
    ({ target, clientX, clientY }) => {
      const { current } = studio;
      if (onControl(target) || current.finished < 1 || !spotAt(clientX, clientY)) return;
      viewer.show(studio.boards.indexOf(current));
    },
    { signal }
  );
  // A finger that starts on an unfinished canvas paints in any direction. Anywhere else, and once
  // the picture is finished, it scrolls the page.
  const holdPage = (event: TouchEvent) => {
    if (studio.current.finished === 1 || event.touches.length > 1 || !event.cancelable) return;
    const [{ clientX, clientY }] = event.touches;
    if (!onControl(event.target) && spotAt(clientX, clientY)) event.preventDefault();
  };
  /** Listens only at the easel, because such a listener slows scrolling down. */
  function arrive(there: boolean) {
    if (there === atEasel) return;
    atEasel = there;
    section.classList.toggle('at-easel', there);
    if (calm) return;
    if (there) addEventListener('touchstart', holdPage, { passive: false, signal });
    else removeEventListener('touchstart', holdPage);
  }

  function placeChoices({ width, height }: Viewport) {
    choices.forEach((made, i) => {
      const board = studio.boards[i];
      const onBig = board === studio.current;
      made.classList.toggle('sr', onBig);
      if (onBig) return made.removeAttribute('style');
      const box = studio.boxOf(board, camera, width, height);
      Object.assign(made.style, {
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.width}px`,
        height: `${Math.min(box.height, height - box.y)}px`
      });
    });
  }

  function stepsAt(time: number, eyes: number): Steps {
    if (calm) {
      const there = Number(time > STILL.from && time < STILL.to);
      return { legs: there, canvas: there, palette: there, eyes };
    }
    const step = ([from, there, leaves, gone]: readonly [number, number, number, number]) =>
      ease(time, from, there) * (1 - ease(time, leaves, gone));
    return { legs: step(LEGS), canvas: step(CANVAS), palette: step(PALETTE), eyes: step(EYES) };
  }

  view.move = createCanvasView(camera, widest);
  avatar.hasEasel = true;
  studio
    .load(({ uniforms }) => {
      prepare.textures(Object.values(uniforms).map(({ value }) => value).filter(isImage));
      wake();
    })
    .catch((error) => console.error('A picture could not be loaded.', error));

  return {
    root,
    resize(next: Viewport) {
      viewport = next;
      studio.setPixel(finePixelSize(next));
      studio.arrange(smallEasels(widest, next), next.tall);
    },
    update(frame: Frame) {
      const { dt, time, snap, cursor } = frame;
      if (frame.story.backdrop === PAINTER || compositor.leaving(PAINTER)) {
        atelier.update(camera, frame.centre, time, frame.viewport.tall);
      }
      const { coming, going } = lookShares(frame);
      const share = coming * (1 - going);
      const near = share > 0;
      arrive(share > AT_EASEL);
      if (time <= SHOWS.from || time >= SHOWS.to) {
        if (studio.root.visible || near) studio.leave();
        page.classList.remove('brush', 'can-open');
        return;
      }
      const spot =
        atEasel && cursor.inside && !viewer.open
          ? studio.spotUnder(screenRay(camera, cursor.x, cursor.y))
          : null;
      studio.update(dt, stepsAt(time, coming), calm ? null : spot, snap);
      if (atEasel) placeChoices(frame.viewport);
      label();
      const finished = studio.current.finished === 1;
      page.classList.toggle('brush', Boolean(spot) && !finished);
      page.classList.toggle('can-open', Boolean(spot) && finished);
    },
    inspect: () => {
      const { current, boards } = studio;
      return {
        current: boards.indexOf(current),
        ready: boards.every(({ ready }) => ready),
        painted: current.painted,
        finished: current.finished,
        /** How much of its colours each canvas shows */
        shows: boards.map(({ uniforms }) => uniforms.uFinished.value as number),
        headSize: avatar.head.scale.x,
        room: atelier.uniforms.uAtelierPan.value.map(({ x, y }) => [x, y]),
        boxes: boards.map(boxOf)
      };
    },
    dispose() {
      arrive(false);
      view.move = null;
      avatar.hasEasel = false;
      for (const made of [...closer, finish, choose]) made.remove();
      section.classList.remove('has-easel');
      page.classList.remove('brush', 'can-open');
      viewer.dispose();
      studio.dispose();
      disposeTree(root);
    }
  };
};
