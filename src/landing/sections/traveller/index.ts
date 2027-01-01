// Traveller: he walks through the trip, past a landmark for each stop, while the passport turns
// to that stop's page. A click on it opens the trip's blog post as a diary.
import { Group } from 'three';
import { createTrip } from '../../backdrops/trip';
import { ENDING, FIRST_PAGE_FROM, stopTime, WALK } from '../../config/timeline';
import { stopAt } from '../../page';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';
import { createDiary, type DiaryStop } from './diary';
import { createPassport } from './passport';
import { stopIds, stopItems } from './stops';

const TRAVELLER = 3;

/** A stop's diary, or null for one without a blog post. */
function diaryOf(item: HTMLElement): DiaryStop | null {
  const link = item.querySelector('a');
  const { stop, day, diary } = item.dataset;
  if (!link || !diary) return null;
  const city = item.querySelector('h3')!.textContent.trim();
  return { id: stop!, city, day: day ? Number(day) : undefined, href: link.href, diary };
}
/** Ctrl, middle and other clicks open a link in a new tab, as everywhere. */
const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

export const create: CreateSection = async ({ camera, calm, compositor, page, signal }) => {
  const section = document.querySelector<HTMLElement>('.panel.traveller')!;
  const items = stopItems();
  const trip = await createTrip(stopIds(), calm);
  await compositor.addBackdrop(TRAVELLER, trip);

  const passport = createPassport(section, items, page.name);
  const stops = items.map(diaryOf);
  const written = stops.filter((stop) => stop !== null);
  let shown = -1;
  let visible = false;

  const diary = createDiary(written, calm, signal, (stop) => {
    // The passport stays at the city that was read last
    const index = stops.findIndex((other) => other === stop);
    if (index >= 0 && (index !== shown || !visible)) page.jump(stopTime(index, items.length));
  });

  // The closed cover opens the start of the first post
  const [first] = written;
  const cover = document.createElement('a');
  if (first) {
    cover.className = 'button open-cover';
    cover.href = first.href.replace(/#.*/, '');
    cover.textContent = 'Open the travel diary';
    section.insertBefore(cover, passport.book); // before the stamps, for the keyboard
  }
  const openAt = (from: Element, photo?: string) => {
    if (shown < 0) {
      if (first) diary.open({ diary: first.diary, href: cover.href, from });
      return;
    }
    const stop = stops[shown];
    if (stop) diary.open({ stop, diary: stop.diary, href: stop.href, photo, from });
  };
  section.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element;
      if (target.closest('.link-stamp')) return;
      if (target.closest('a')) {
        if (!plainClick(event) || (shown >= 0 && !stops[shown])) return;
        event.preventDefault();
        return openAt(passport.book);
      }
      if (!target.closest('.book')) return;
      const photo = target.closest('figure');
      openAt(
        photo ?? target.closest('.page') ?? passport.book,
        photo?.querySelector('picture')?.dataset.photo
      );
    },
    { signal }
  );

  // A mouse or the keyboard gets there first; a finger only passes by while scrolling
  const expect = (event: Event) => {
    const stop = stops[shown];
    const finger = event instanceof PointerEvent && event.pointerType !== 'mouse';
    if (stop && !finger && (event.target as Element).closest('.book, a')) diary.warmPictures(stop);
  };
  section.addEventListener('pointerover', expect, { signal });
  section.addEventListener('focusin', expect, { signal });

  return {
    root: new Group(),
    inspect: () => ({ ...trip.inspect(), page: shown }),
    update({ time, snap, story, viewport }: Frame) {
      visible = story.passport;
      const index =
        time < FIRST_PAGE_FROM ? -1
        : viewport.tall && time > ENDING.stamps ? items.length
        : stopAt(story.walked, items.length);
      if (index !== shown || snap) {
        shown = index;
        passport.show(index, snap);
        passport.book.classList.toggle('readable', Boolean(index < 0 ? first : stops[index]));
        const next = stops[Math.max(0, index)];
        if (visible && next) diary.warm(next);
      }
      if (story.backdrop === TRAVELLER || compositor.leaving(TRAVELLER)) {
        trip.update(camera, (story.walked - WALK.firstStop) / WALK.stopSpacing, time, viewport.tall);
      }
    },
    dispose() {
      diary.dispose();
      cover.remove();
      passport.dispose();
    }
  };
};
