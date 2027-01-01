// The menu: a capsule of glass on the right edge. Closed it shows how far along the page is, one
// part per section; open it is a list of them. The links are in the HTML and work without this,
// which adds progress, springs, and choosing by pressing, sliding and letting go.
//   Mouse: pointing at it opens it. Touch: a tap opens it, a second tap goes. Keyboard: Tab opens
//   it, Enter goes, Escape closes it.
import { clamp, mix } from '../math';
import { createLens } from './lens';
import { createSpring } from './spring';

/** CSS pixels. landing-menu.css has the same sizes for the page without scripts. */
export const MENU_SIZE = {
  closed: { width: 18, height: 235 },
  open: { width: 168, height: 306 },
  corner: 26
} as const;
const CLOSES_AFTER = { leaving: 300, choosing: 260 };
/** Each row's name comes this many milliseconds after the one before. */
const NAME_DELAY = 35;
/** Moved this far, a press is a slide. */
const SLIDE = 10;
/** A finger may end up this far outside. */
const OUTSIDE = { sideways: 40, upright: 20 };
/** Touch scrolling closes it, except what is left of the scrolling before. */
const SCROLL_CLOSES = { after: 500, share: 0.12 };
/** Longest step, in seconds. */
const LONGEST = 0.05;
/** Progress is shown in this many steps, so that it is not written every frame. */
const PROGRESS_STEPS = 200;
const NONE = -1;

interface Options {
  /** Where each section starts, in the measure given to `update`, and where the last one ends */
  bounds(): readonly number[];
  /** Sections that need white text */
  dark: readonly boolean[];
  /** `byKeyboard`: or with a screen reader */
  go(index: number, byKeyboard: boolean): void;
  /** Its rim bends what is behind it. Too much work for phones, which show it frosted */
  bends: boolean;
  /** Reduced motion: no springs */
  calm: boolean;
  signal: AbortSignal;
}

const plainClick = ({ ctrlKey, metaKey, shiftKey, altKey }: MouseEvent) =>
  !ctrlKey && !metaKey && !shiftKey && !altKey;

export function createMenu(nav: HTMLElement, { bounds, dark, go, bends, calm, signal }: Options) {
  const glass = nav.querySelector<HTMLElement>('.glass')!;
  const back = nav.querySelector<HTMLElement>('.back')!;
  const drop = nav.querySelector<HTMLElement>('.drop')!;
  const { closed, open: opened, corner } = MENU_SIZE;
  const rows = [...nav.querySelectorAll('a')].map((link) => ({
    link,
    bar: link.querySelector('i')!,
    name: link.querySelector('span')!,
    progress: NONE,
    /** 0 hidden to 1 shown */
    shown: createSpring(0, 300, 21),
    /** Width of its bar, and how far its name leans out */
    size: createSpring(1, 420, 20)
  }));
  // Long names from the content file make it wider
  const widest = Math.max(...rows.map(({ name }) => name.offsetWidth));
  const openWidth = Math.max(opened.width, widest + 48);
  const lens = bends ? createLens(back, openWidth, opened.height, corner) : null;

  const width = createSpring(closed.width, 330, 20);
  const height = createSpring(closed.height, 300, 23);
  /** The row the drop of liquid is on */
  const place = createSpring(0, 420, 25);
  const press = createSpring(1, 560, 17);
  /** Towards the pointer, -1 up to 1 down */
  const lean = createSpring(0, 170, 17);
  const springs = [width, height, place, press, lean, ...rows.flatMap((row) => [row.shown, row.size])];

  let open = false;
  let current = 0;
  let hot = NONE;
  /** Where the pointer is, in rows */
  let pointer: number | null = null;
  let held: { y: number; slid: boolean; wasOpen: boolean } | null = null;
  let touch = false;
  /** The row the names appear from */
  let from = 0;
  let openedAt = 0;
  let openedScroll = 0;
  let timer = 0;
  let request = 0;
  let last = 0;

  function draw() {
    const w = Math.max(12, width.value);
    const h = height.value;
    const share = clamp((w - closed.width) / (openWidth - closed.width), 0, 1);
    const padding = mix(5, 8, share);
    const row = (h - 2 * padding) / rows.length;
    const stretch = clamp(Math.abs(place.speed) * 0.045, 0, 0.55);
    Object.assign(glass.style, {
      width: `${w}px`,
      height: `${h}px`,
      padding: `${padding}px 0`,
      borderRadius: `${Math.min(w / 2, corner)}px`,
      transform:
        `translate(${-lean.value * lean.value * 1.5}px, ${lean.value * 5 - h / 2}px) ` +
        `scale(${press.value}, ${2 - press.value})`
    });
    lens?.resize(w, h);
    const margin = mix(2.5, 6, share);
    const dropHeight = (row - mix(0, 4, share)) * (1 + stretch);
    const dropWidth = (w - 2 * margin) * (1 - stretch * 0.22);
    Object.assign(drop.style, {
      width: `${dropWidth}px`,
      height: `${dropHeight}px`,
      transform:
        `translate(${(w - dropWidth) / 2}px, ${padding + (place.value + 0.5) * row - dropHeight / 2}px)`
    });
    for (const { bar, name, shown, size } of rows) {
      name.style.opacity = String(clamp(shown.value * 1.3 - 0.2, 0, 1));
      name.style.transform =
        `translateX(${(1 - shown.value) * 26 + (size.value - 1) * 5}px) scale(${0.86 + 0.14 * shown.value})`;
      bar.style.transform = `translateX(${mix(0, -8, share)}px) scaleX(${size.value})`;
    }
  }

  function tick(time: number) {
    const seconds = clamp((time - last) / 1000, 0, LONGEST);
    last = time;
    rows.forEach(({ shown }, i) => {
      if (open && time - openedAt > NAME_DELAY * Math.abs(i - from)) shown.target = 1;
    });
    for (const spring of springs) calm ? spring.settle() : spring.step(seconds);
    const arrived = springs.every(({ still }) => still) && (!open || rows.every(({ shown }) => shown.target));
    if (arrived) springs.forEach((spring) => spring.settle());
    draw();
    request = arrived ? 0 : requestAnimationFrame(tick);
  }
  function wake() {
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(tick);
  }

  function aim() {
    place.target = hot === NONE ? current : hot;
    rows.forEach(({ size }, i) => {
      const near = pointer === null ? 0 : Math.exp(-1.1 * (i - pointer) ** 2);
      size.target = open && pointer !== null ? 1 + 0.9 * near : i === current ? 1.25 : 1;
    });
    const middle = (rows.length - 1) / 2;
    lean.target = open && pointer !== null ? clamp((pointer - middle) / (middle + 0.5), -1, 1) : 0;
    wake();
  }
  function setOpen(next: boolean) {
    clearTimeout(timer);
    if (next === open) return;
    open = next;
    nav.classList.toggle('open', open);
    width.target = open ? openWidth : closed.width;
    height.target = open ? opened.height : closed.height;
    if (open) {
      openedAt = performance.now();
      openedScroll = scrollY;
      from = hot === NONE ? current : hot;
    } else {
      for (const { shown } of rows) shown.target = 0;
      hot = NONE;
      pointer = null;
    }
    aim();
  }
  const usesKeyboard = () => nav.querySelector(':focus-visible') !== null;
  function closeLater() {
    clearTimeout(timer);
    timer = window.setTimeout(() => usesKeyboard() || setOpen(false), CLOSES_AFTER.leaving);
  }
  function pointAt({ clientY }: PointerEvent) {
    const box = glass.getBoundingClientRect();
    pointer = clamp(((clientY - box.top) / box.height) * rows.length - 0.5, -0.5, rows.length - 0.5);
    const next = clamp(Math.round(pointer), 0, rows.length - 1);
    if (next !== hot) {
      hot = next;
      if (held?.slid && touch) navigator.vibrate?.(6);
    }
    aim();
  }
  function choose(index: number, byKeyboard = false) {
    hot = index;
    press.value = Math.min(press.value, 0.95);
    press.speed = 1.2;
    aim();
    go(index, byKeyboard);
    if (touch) timer = window.setTimeout(() => setOpen(false), CLOSES_AFTER.choosing);
  }
  function letGo({ clientX, clientY }: PointerEvent, counts: boolean) {
    if (!held) return;
    const { wasOpen, slid } = held;
    held = null;
    press.target = 1;
    wake();
    const box = nav.getBoundingClientRect();
    const inside =
      clientX > box.left - OUTSIDE.sideways &&
      clientY > box.top - OUTSIDE.upright &&
      clientY < box.bottom + OUTSIDE.upright;
    // The tap that opens it does not choose a section as well
    if (counts && inside && (wasOpen || slid)) choose(hot);
    if (touch) {
      pointer = null;
      aim();
    } else if (!inside) closeLater();
  }

  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void
  ) => nav.addEventListener(type, listener, { signal });
  on('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    touch = false;
    pointAt(event);
    setOpen(true);
  });
  on('pointerleave', ({ pointerType }) => {
    if (pointerType !== 'mouse' || held) return;
    hot = NONE;
    pointer = null;
    aim();
    closeLater();
  });
  on('pointerdown', (event) => {
    if (event.button || !plainClick(event)) return; // opens a new tab, as with any link
    clearTimeout(timer);
    touch = event.pointerType !== 'mouse';
    held = { y: event.clientY, slid: false, wasOpen: open };
    nav.setPointerCapture(event.pointerId);
    pointAt(event);
    setOpen(true);
    from = hot;
    press.target = 0.93;
    wake();
  });
  on('pointermove', (event) => {
    if (held && Math.abs(event.clientY - held.y) > SLIDE) held.slid = true;
    if (held || event.pointerType === 'mouse') pointAt(event);
  });
  on('pointerup', (event) => letGo(event, true));
  on('pointercancel', (event) => letGo(event, false));
  // Dragging a link would take the pointer away
  on('dragstart', (event) => event.preventDefault());
  on('click', (event) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    // Without a pointer it comes from the keyboard or a screen reader. The rest is done above
    const index = rows.findIndex(({ link }) => link.contains(event.target as Node));
    if (event.detail === 0 && index >= 0) choose(index, true);
  });
  on('focusin', ({ target }) => {
    if (!usesKeyboard()) return;
    hot = rows.findIndex(({ link }) => link === target);
    setOpen(true);
    aim();
  });
  on('focusout', () => {
    if (touch || nav.matches(':hover')) return;
    hot = NONE;
    aim();
    closeLater();
  });
  on('keydown', ({ key }) => {
    if (key !== 'Escape') return;
    setOpen(false);
    (document.activeElement as HTMLElement).blur();
  });
  addEventListener(
    'pointerdown',
    ({ target }) => open && !nav.contains(target as Node) && setOpen(false),
    { signal }
  );
  addEventListener(
    'scroll',
    () => {
      if (!open || !touch) return;
      if (performance.now() < openedAt + SCROLL_CLOSES.after) openedScroll = scrollY;
      else if (Math.abs(scrollY - openedScroll) > innerHeight * SCROLL_CLOSES.share) setOpen(false);
    },
    { signal, passive: true }
  );
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    cancelAnimationFrame(request);
    lens?.dispose();
    nav.classList.remove('live', 'open', 'dark');
    for (const element of [glass, drop, ...rows.flatMap(({ bar, name }) => [bar, name])]) {
      element.removeAttribute('style');
    }
    for (const { link } of rows) link.removeAttribute('aria-current');
  });

  nav.classList.add('live');
  draw();

  return {
    /** Nothing is moving, so nothing runs. */
    get still() {
      return !request;
    },
    /** `where`: how far down the page, in the same measure as `bounds`. */
    update(where: number) {
      let now = 0;
      const starts = bounds();
      rows.forEach((row, i) => {
        const done = clamp((where - starts[i]) / (starts[i + 1] - starts[i]), 0, 1);
        const progress = Math.round(done * PROGRESS_STEPS) / PROGRESS_STEPS;
        if (where >= starts[i]) now = i;
        if (progress === row.progress) return;
        row.progress = progress;
        row.bar.style.setProperty('--done', String(progress));
      });
      if (now === current && rows[now].link.hasAttribute('aria-current')) return;
      rows[current].link.removeAttribute('aria-current');
      rows[now].link.setAttribute('aria-current', 'true');
      current = now;
      nav.classList.toggle('dark', dark[now]);
      aim();
    }
  };
}

export type Menu = ReturnType<typeof createMenu>;
