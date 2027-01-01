// The HTML side of the animated page: switches the layout, shows the right text, and turns
// scrolling and keyboard focus into positions on the timeline.
import {
  afterTurning,
  CONTACT,
  JUMP_COLOURS,
  menuBounds,
  SECTION_START,
  stopTime,
  WALK,
  type PanelId
} from './config/timeline';
import { clamp } from './math';
import { createScroll } from './scroll';
import type { StoryState, Viewport } from './types';

const ANIMATED = 'animated';
/** On the first screen, where he can try on outfits. */
const HERO = 'on-hero';
const TRAVELLER = 3;
/** The links on the passport's last page are in the Traveller section, but belong to the next one. */
const STAMP = '.link-stamp';

/** Which stop of the trip he is passing. */
export const stopAt = (walked: number, count: number) =>
  clamp(Math.round((walked - WALK.firstStop) / WALK.stopSpacing), 0, count - 1);

export function createPage(canvas: HTMLCanvasElement, calm: boolean) {
  const root = document.documentElement;
  const main = document.querySelector('main')!;
  const panels = [...main.querySelectorAll<HTMLElement>('.panel')];
  const stops = [...main.querySelectorAll<HTMLElement>('.stops > li')];
  /** Content decides how long the page is. */
  const counts = { jobs: main.querySelectorAll('.jobs > li').length, stops: stops.length };
  const scrolls = { wide: createScroll(counts, false), tall: createScroll(counts, true) };
  let tall = canvas.clientWidth < canvas.clientHeight;
  let scroll = tall ? scrolls.tall : scrolls.wide;
  let height = canvas.clientHeight;
  let bounds = menuBounds(tall).map(scroll.toScroll);
  /** Where the visitor has scrolled to, before reduced motion picks a still */
  let place = 0;
  let shown: PanelId | null | undefined;
  let passport: boolean | undefined;
  let hero: boolean | undefined;
  let stop: number | undefined;

  const jump = (time: number, smooth = false) =>
    scrollTo({ top: scroll.toScroll(time) * canvas.clientHeight, behavior: smooth ? 'smooth' : 'instant' });

  /** The section the reader is in on the plain page, or below zero at the top. */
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
    if (index >= 0) jump(SECTION_START[index as PanelId]);
  }
  const setLength = () => (main.style.height = `${(scroll.length + 1) * 100}lvh`);

  return {
    counts,
    name: root.querySelector('h1')!.textContent.trim().replace(/\s+/g, ' '),
    jump,
    /** How far down the page is, in screens, and where the parts of the menu start there. */
    scrolled: () => scrollY / canvas.clientHeight,
    menuBounds: () => bounds,
    goal() {
      const screens = scrollY / canvas.clientHeight;
      place = scroll.goalFor(screens, false);
      return calm ? scroll.goalFor(screens, true) : place;
    },
    /** Keeps the visitor at the same moment: the ending has another length on tall screens. */
    resize(next: Viewport) {
      const turned = next.tall !== tall;
      if (!turned && next.height === height) return;
      height = next.height;
      const same = turned ? afterTurning(place, next.tall) : place;
      tall = next.tall;
      scroll = tall ? scrolls.tall : scrolls.wide;
      bounds = menuBounds(tall).map(scroll.toScroll);
      if (!root.classList.contains(ANIMATED)) return;
      setLength();
      jump(same);
    },
    /**
     * Goes to a part of the menu, 0 being the top. The keyboard goes along, or it would carry on
     * in the menu.
     */
    openPart(index: number, byKeyboard: boolean) {
      const panel = panels[index - 1] as HTMLElement | undefined;
      const hash = `#${panel?.id ?? 'top'}`;
      if (location.hash !== hash) history.pushState(null, '', hash);
      jump(index ? SECTION_START[(index - 1) as PanelId] : 0);
      if (!byKeyboard) return;
      const goal = panel ?? main;
      goal.tabIndex = -1;
      goal.focus({ preventScroll: true });
    },

    /** Switches to the fixed layout and keeps the reader in the same section. */
    enter(signal: AbortSignal) {
      const section = sectionInView();
      setLength();
      root.classList.add(ANIMATED);
      if (section >= 0) jump(SECTION_START[section as PanelId]);

      addEventListener('hashchange', openHash, { signal });
      // Tabbing into a section that is not on show takes the page there.
      main.addEventListener(
        'focusin',
        ({ target }) => {
          const index = (target as Element).closest(STAMP)
            ? CONTACT
            : panels.findIndex((panel) => panel.contains(target as Node));
          const stopIndex = stops.findIndex((item) => item.contains(target as Node));
          if (stopIndex >= 0) {
            if (stopIndex !== stop || shown !== index) jump(stopTime(stopIndex, stops.length));
          } else if (index >= 0 && index !== shown) jump(SECTION_START[index as PanelId]);
        },
        { signal }
      );
    },

    update({ panel, passport: showsPassport, walked, hero: onHero }: StoryState) {
      if (panel !== shown || showsPassport !== passport) {
        shown = panel;
        passport = showsPassport;
        panels.forEach((element, i) =>
          element.classList.toggle('on', i === TRAVELLER ? showsPassport : i === panel)
        );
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
      root.dataset.backdrop = index > 0 ? String(index - 1) : 'paper';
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
