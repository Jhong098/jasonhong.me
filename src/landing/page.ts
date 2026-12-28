// The HTML side of the animated page: switches the layout, shows the right text, and turns
// scrolling and keyboard focus into positions on the timeline.
import { SECTION_START, TIMELINE_END, WALK } from './config/timeline';
import { clamp, ease } from './math';
import type { OutfitId } from './outfits';
import { goalFor, PAGE_LENGTH, toScroll } from './scroll';
import type { StoryState } from './types';

const ANIMATED = 'animated';
/** The name leaves upwards as the camera backs away. */
const NAME_LEAVES = { from: 0.05, to: 0.6, screens: 0.45 };
const STOP_SHOWS_FROM = 11.3;

/** Which stop of the trip he is passing. */
export const stopAt = (walked: number, count: number) =>
  clamp(Math.round((walked - WALK.firstStop) / WALK.stopSpacing), 0, count - 1);

/** Where on the timeline a stop is on show. */
export const stopTime = (index: number) =>
  Math.max(
    STOP_SHOWS_FROM,
    WALK.from +
      ((index * WALK.stopSpacing + WALK.firstStop) / WALK.distance) * (TIMELINE_END - WALK.from)
  );

export function createPage(canvas: HTMLCanvasElement, calm: boolean) {
  const root = document.documentElement;
  const main = document.querySelector('main')!;
  const name = main.querySelector('h1')!;
  const panels = [...main.querySelectorAll<HTMLElement>('.panel')];
  const stops = [...main.querySelectorAll<HTMLElement>('.stops > li')];
  let shown: OutfitId | null | undefined;
  let backdrop: OutfitId | null | undefined;
  let stop: number | undefined;

  const jump = (time: number) =>
    scrollTo({ top: toScroll(time) * canvas.clientHeight, behavior: 'instant' });

  /** The section the reader is in on the plain page, or null at the top and in the footer. */
  function sectionInView() {
    const middle = innerHeight / 2;
    return panels.findIndex((panel) => {
      const { top, bottom } = panel.getBoundingClientRect();
      return top <= middle && bottom > middle;
    });
  }

  function openHash() {
    const index = panels.findIndex((panel) => `#${panel.id}` === location.hash);
    if (index >= 0) jump(SECTION_START[index as OutfitId]);
  }

  return {
    jump,
    goal: () => goalFor(scrollY / canvas.clientHeight, calm),

    /** Switches to the fixed layout and keeps the reader in the same section. */
    enter(signal: AbortSignal) {
      const section = sectionInView();
      const atEnd = section < 0 && scrollY > innerHeight;
      main.style.height = `${(PAGE_LENGTH + 1) * 100}lvh`;
      root.classList.add(ANIMATED);
      if (atEnd) scrollTo({ top: root.scrollHeight, behavior: 'instant' });
      else if (section >= 0) jump(SECTION_START[section as OutfitId]);

      addEventListener('hashchange', openHash, { signal });
      // Tabbing into a section that is not on show takes the page there.
      main.addEventListener(
        'focusin',
        ({ target }) => {
          const index = panels.findIndex((panel) => panel.contains(target as Node));
          const stopIndex = stops.findIndex((item) => item.contains(target as Node));
          if (stopIndex >= 0) {
            if (stopIndex !== stop || shown !== index) jump(stopTime(stopIndex));
          } else if (index >= 0 && index !== shown) jump(SECTION_START[index as OutfitId]);
        },
        { signal }
      );
    },

    update({ panel, backdrop: colour, walked }: StoryState, time: number) {
      const leaving = ease(time, NAME_LEAVES.from, NAME_LEAVES.to) * NAME_LEAVES.screens;
      name.style.transform = `translateY(${(-leaving * 100).toFixed(2)}lvh)`;
      if (panel !== shown) {
        shown = panel;
        panels.forEach((element, i) => element.classList.toggle('on', i === panel));
      }
      if (colour !== backdrop) {
        backdrop = colour;
        root.dataset.backdrop = String(colour ?? 'paper');
      }
      const next = stopAt(walked, stops.length);
      if (next !== stop) {
        stop = next;
        stops.forEach((element, i) => element.classList.toggle('on', i === next));
      }
    },

    /** Hides the picture for a moment while the page cuts between far apart sections. */
    fade(hidden: boolean) {
      canvas.style.opacity = hidden ? '0' : '';
    },

    /** Back to the plain page, in the same section. */
    leave() {
      if (!root.classList.contains(ANIMATED)) return;
      const section = shown;
      root.classList.remove(ANIMATED);
      delete root.dataset.backdrop;
      main.style.height = '';
      name.style.transform = '';
      canvas.style.opacity = '';
      if (section != null) panels[section].scrollIntoView({ behavior: 'instant' });
    }
  };
}
