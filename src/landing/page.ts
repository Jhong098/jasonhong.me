// The HTML side of the animated page: switches the layout, shows the right text, and turns
// scrolling and keyboard focus into positions on the timeline.
import { JUMP_COLOURS, MENU_BOUNDS, SECTION_START, stopTime, WALK } from './config/timeline';
import { clamp } from './math';
import type { OutfitId } from './outfits';
import { createScroll } from './scroll';
import type { StoryState } from './types';

const ANIMATED = 'animated';
/** On the first screen, where he can try on outfits. */
const HERO = 'on-hero';

/** Which stop of the trip he is passing. */
export const stopAt = (walked: number, count: number) =>
  clamp(Math.round((walked - WALK.firstStop) / WALK.stopSpacing), 0, count - 1);

export function createPage(canvas: HTMLCanvasElement, calm: boolean) {
  const root = document.documentElement;
  const main = document.querySelector('main')!;
  const panels = [...main.querySelectorAll<HTMLElement>('.panel')];
  const stops = [...main.querySelectorAll<HTMLElement>('.stops > li')];
  /** Content decides how long the page is. */
  const scroll = createScroll({
    jobs: main.querySelectorAll('.jobs > li').length,
    stops: stops.length
  });
  let shown: OutfitId | null | undefined;
  let hero: boolean | undefined;
  let stop: number | undefined;

  const jump = (time: number, smooth = false) =>
    scrollTo({ top: scroll.toScroll(time) * canvas.clientHeight, behavior: smooth ? 'smooth' : 'instant' });

  /** The section the reader is in on the plain page, or null at the top and in the footer. */
  function sectionInView() {
    const middle = innerHeight / 2;
    return panels.findIndex((panel) => {
      const { top, bottom } = panel.getBoundingClientRect();
      return top <= middle && bottom > middle;
    });
  }

  function openHash() {
    if (location.hash === '#top') jump(0);
    const index = panels.findIndex((panel) => `#${panel.id}` === location.hash);
    if (index >= 0) jump(SECTION_START[index as OutfitId]);
  }

  return {
    counts: scroll.counts,
    name: root.querySelector('h1')!.textContent.trim().replace(/\s+/g, ' '),
    jump,
    /** How far down the page is, in screens, and where the parts of the menu start there. */
    scrolled: () => scrollY / canvas.clientHeight,
    menuBounds: MENU_BOUNDS.map(scroll.toScroll),
    goal: () => scroll.goalFor(scrollY / canvas.clientHeight, calm),
    /**
     * Goes to a part of the menu, 0 being the top. The keyboard goes along, or it would carry on
     * in the menu.
     */
    openPart(index: number, byKeyboard: boolean) {
      const panel = panels[index - 1] as HTMLElement | undefined;
      const hash = `#${panel?.id ?? 'top'}`;
      if (location.hash !== hash) history.pushState(null, '', hash);
      jump(index ? SECTION_START[(index - 1) as OutfitId] : 0);
      if (!byKeyboard) return;
      const goal = panel ?? main;
      goal.tabIndex = -1;
      goal.focus({ preventScroll: true });
    },

    /** Switches to the fixed layout and keeps the reader in the same section. */
    enter(signal: AbortSignal) {
      const section = sectionInView();
      const atEnd = section < 0 && scrollY > innerHeight;
      main.style.height = `${(scroll.length + 1) * 100}lvh`;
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
            if (stopIndex !== stop || shown !== index) jump(stopTime(stopIndex, stops.length));
          } else if (index >= 0 && index !== shown) jump(SECTION_START[index as OutfitId]);
        },
        { signal }
      );
    },

    update({ panel, walked, hero: onHero }: StoryState) {
      if (panel !== shown) {
        shown = panel;
        panels.forEach((element, i) => element.classList.toggle('on', i === panel));
      }
      if (onHero !== hero) {
        hero = onHero;
        root.classList.toggle(HERO, hero);
      }
      const next = stopAt(walked, stops.length);
      if (next !== stop) {
        stop = next;
        stops.forEach((element, i) => element.classList.toggle('on', i === next));
      }
    },

    /** A dialog lies over the whole page and has finished opening. */
    covered() {
      const dialog = document.querySelector('dialog[open]');
      return Boolean(dialog && !dialog.getAnimations({ subtree: true }).length);
    },

    /** Hides the picture while the page cuts to a far section. Shows that section's colour. */
    hide(goal: number) {
      const index = JUMP_COLOURS.findIndex((to) => goal < to);
      root.dataset.backdrop = index === 0 ? 'paper' : String(index < 0 ? 3 : index - 1);
      canvas.style.opacity = '0';
    },
    show() {
      canvas.style.opacity = '';
    },

    /** Back to the plain page, in the same section. */
    leave() {
      if (!root.classList.contains(ANIMATED)) return;
      const section = shown;
      root.classList.remove(ANIMATED, HERO);
      delete root.dataset.backdrop;
      main.style.height = '';
      canvas.style.opacity = '';
      if (section != null) panels[section].scrollIntoView({ behavior: 'instant' });
    }
  };
}

export type Page = ReturnType<typeof createPage>;
