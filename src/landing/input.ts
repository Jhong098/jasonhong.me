// The cursor, and what the visitor tries on. Other modules read these from the Frame.
import type { OutfitId } from './outfits';
import type { Frame } from './types';

/** Pixels. A longer move is a drag, not a click. */
const CLICK_MOVES = 8;

export function createCursor(signal: AbortSignal) {
  const cursor: Frame['cursor'] = { x: 0, y: 0, inside: false };
  const options = { passive: true, signal };
  const leave = () => {
    cursor.inside = false;
  };
  const move = ({ clientX, clientY }: PointerEvent) => {
    cursor.x = (clientX / innerWidth) * 2 - 1;
    cursor.y = (clientY / innerHeight) * 2 - 1;
    cursor.inside = true;
  };
  addEventListener('pointermove', move, options);
  addEventListener('pointerdown', move, options);
  addEventListener('pointerup', (event) => event.pointerType === 'touch' && leave(), options);
  addEventListener('pointercancel', leave, options);
  document.documentElement.addEventListener('pointerleave', leave, options);
  return cursor;
}

/** A click anywhere on the first screen puts on the next outfit; the buttons choose one. */
export function createVisitor(signal: AbortSignal, onFirstScreen: () => boolean) {
  const visitor: Frame['visitor'] = { chosen: 0, picked: false };
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.outfits button')];
  const wear = (outfit: number) => {
    visitor.chosen = outfit as OutfitId;
    visitor.picked = true;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === outfit)));
  };
  buttons.forEach((button, i) => button.addEventListener('click', () => wear(i), { signal }));

  let pressed = { x: 0, y: 0 };
  addEventListener('pointerdown', ({ clientX: x, clientY: y }) => (pressed = { x, y }), { signal });
  addEventListener(
    'click',
    ({ target, clientX, clientY }) => {
      const onControl = (target as Element).closest?.('button, a, dialog');
      const moved = Math.hypot(clientX - pressed.x, clientY - pressed.y);
      if (onFirstScreen() && !onControl && moved <= CLICK_MOVES) wear((visitor.chosen + 1) % 4);
    },
    { signal }
  );
  return visitor;
}
