// The laptop's screen as a small desktop. Every job is a file in its own window: scrolling brings
// the next one up from below and pushes the last one off the top. When the scrolling stops they
// settle on the nearest job; the page itself stays where the visitor left it. The list at the side
// shows where you are and jumps. It reuses the job list already in the page.
import type { Page } from '../../page';
import { clamp, ease } from '../../math';
import type { Frame } from '../../types';
import { jobAt, jobStops } from './job-stops';
import { createCaret, createTyping, element } from './typing';
import './desktop.css';

/** On the timeline: the lid is open far enough to see the screen. */
const SHOWS = { from: 1.75, to: 5.25 };
const LETTERS_PER_SECOND = 62;
/** He types once the window is this close to its place. */
const IN_PLACE = 0.03;
/** Resting: timeline units a second, and for how many seconds. */
const RESTS = { below: 0.06, after: 0.12 };
/** The windows keep up with the scrolling, then settle more softly. */
const FOLLOWS = { stiffness: 520, damping: 44 };
const SETTLES = { stiffness: 150, damping: 17 };
/** From one window to the next, in window heights. On tall screens it has to clear the list. */
const APART = { wide: 1.1, tall: 1.46 };
/** A window gets this much smaller on its way out. */
const SHRINKS = 0.07;
/** This many windows away nothing of it is in view. */
const GONE = 1.7;
/** Share of its normal size a long text may shrink to. */
const SMALLEST = 0.55;
const NONE = -2;
const CLOCK_EVERY = 20_000;
/** Each job's file has the next of these colours. */
const FILE_COLOURS = [
  ['#FFB340', '#FF8A00'],
  ['#5AC8FA', '#0A84FF'],
  ['#63E6BE', '#12A57C'],
  ['#FF8FA3', '#FF375F'],
  ['#C9A7FF', '#7D5CFF']
];
const PAPER = ['#fff', '#d5dbea'];

function fileIcon([from, to]: string[]) {
  const icon = element('i', 'file');
  icon.style.setProperty('--from', from);
  icon.style.setProperty('--to', to);
  return icon;
}

export function createDesktop(section: HTMLElement, page: Page, calm: boolean) {
  const screen = section.querySelector<HTMLElement>('.log')!;
  const list = screen.querySelector<HTMLElement>('.jobs')!;
  const original = list.innerHTML;
  const caret = createCaret();
  const bar = element('div', 'menubar');
  const clock = element('span');
  bar.append(element('b'), clock);
  bar.setAttribute('aria-hidden', 'true');
  const index = element('div', 'index');
  index.setAttribute('role', 'group');
  index.setAttribute('aria-label', 'Jobs');
  const icons = element('div', 'icons');

  const items = [...list.children] as HTMLElement[];
  const stops = jobStops(items.length);
  const last = items.length - 1;
  const windows = items.map((item, i) => {
    const heading = item.querySelector('h3')!;
    const years = item.querySelector('.years')!;
    const company = heading.firstChild!.textContent!.trim();
    const summary = item.querySelector<HTMLElement>('p:last-child')!;
    const title = element('div', 'titlebar');
    title.setAttribute('aria-hidden', 'true');
    const lights = element('span', 'lights');
    lights.append(element('i'), element('i'), element('i'));
    title.append(lights, element('span', 'filename', `${item.dataset.job}.ts`));
    const about = element('div', 'about');
    about.append(item.querySelector('.role')!, years);
    heading.textContent = company;
    const body = element('div', 'body');
    body.append(heading, about, summary);
    item.replaceChildren(title, body);
    item.classList.add('window');

    const button = element('button');
    const year = years.textContent!.match(/\d{4}/)?.[0] ?? '';
    button.append(
      fileIcon(FILE_COLOURS[i % FILE_COLOURS.length]),
      element('b', '', company),
      element('span', '', year)
    );
    // Wide screens show the name, tall ones the year
    button.setAttribute('aria-label', `Show ${company} ${year}`.trim());
    button.addEventListener('click', () => page.jump(stops[i], !calm));
    index.append(button);
    return { item, body, summary, button, typing: createTyping(summary, caret) };
  });

  icons.append(section.querySelector<HTMLTemplateElement>('.work-links')!.content.cloneNode(true));
  for (const link of icons.querySelectorAll('a')) {
    const isFile = /\.\w+$/.test(link.pathname);
    link.replaceChildren(
      isFile ? fileIcon(PAPER) : element('i', 'folder'),
      element('span', '', link.textContent!.trim())
    );
  }
  screen.prepend(bar);
  screen.append(index, icons);
  section.classList.add('has-desktop');
  screen.classList.toggle('calm', calm);

  const tellTime = () =>
    (clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
  tellTime();
  const ticking = setInterval(tellTime, CLOCK_EVERY);

  /** 0 the first window is in place, 1 the second... -1 all are still below. */
  let place = -1;
  let speed = 0;
  let drawn: number | null = null;
  let front = NONE;
  /** From one window to the next, in pixels. */
  let apart = 0;
  let before = 0;
  let quiet = 0;
  let shown: boolean | undefined;

  function measure() {
    if (calm || !items[0].offsetHeight) return;
    const tall = screen.offsetWidth < screen.offsetHeight;
    apart = items[0].offsetHeight * (tall ? APART.tall : APART.wide);
    // Long texts get smaller until they fit their window
    for (const { item, body } of windows) {
      item.style.removeProperty('--fit');
      for (let size = 1; size > SMALLEST && body.scrollHeight > body.clientHeight + 1; size -= 0.05) {
        item.style.setProperty('--fit', size.toFixed(2));
      }
    }
    drawn = null;
    front = NONE;
  }
  const watcher = new ResizeObserver(measure);

  function draw() {
    if (place === drawn) return;
    drawn = place;
    windows.forEach(({ item }, i) => {
      const away = i - place;
      const share = Math.min(1, Math.abs(away));
      item.style.transform =
        share < 0.001 ? 'none' : `translate(0, ${away * apart}px) scale(${1 - SHRINKS * share})`;
      // Not `visibility`, which would take the text from screen readers
      item.classList.toggle('gone', Math.abs(away) >= GONE);
    });
    const next = Math.round(place);
    if (next === front) return;
    front = next;
    windows.forEach(({ item, button }, i) => {
      item.classList.toggle('front', i === front);
      for (const each of [item, button]) {
        if (i === front) each.setAttribute('aria-current', 'true');
        else each.removeAttribute('aria-current');
      }
    });
    windows[front]?.summary.append(caret);
    showInIndex(windows[Math.max(0, front)].button);
  }
  /** With many jobs the list scrolls by itself. Not scrollIntoView, which moves the page too. */
  function showInIndex({ offsetLeft, offsetTop, offsetWidth, offsetHeight }: HTMLElement) {
    index.scrollTo({
      left: offsetLeft + (offsetWidth - index.clientWidth) / 2,
      top: offsetTop + (offsetHeight - index.clientHeight) / 2
    });
  }

  function move(dt: number, time: number, snap: boolean) {
    const goal = jobAt(time, stops);
    if (dt) {
      quiet = Math.abs(time - before) / dt < RESTS.below ? quiet + dt : 0;
      before = time;
    }
    const resting = quiet > RESTS.after;
    const target = resting ? Math.round(goal) : goal;
    const { stiffness, damping } = resting ? SETTLES : FOLLOWS;
    if (snap) {
      place = Math.round(goal);
      speed = 0;
      before = time;
    } else {
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        speed += ((target - place) * stiffness - speed * damping) * (dt / steps);
        place += speed * (dt / steps);
      }
    }
    place = clamp(place, -1, last);
    if (Math.abs(target - place) < 0.0008 && Math.abs(speed) < 0.01) {
      place = target;
      speed = 0;
    }
    draw();
  }

  if (calm) windows.forEach(({ typing }) => typing.finish());
  else {
    watcher.observe(screen);
    document.fonts.addEventListener('loadingdone', measure);
  }

  return {
    element: screen,
    /** True while he types a job. */
    typing: false,
    update({ dt, time, snap }: Frame) {
      this.typing = false;
      if (calm) return;
      const visible = time > SHOWS.from && time < SHOWS.to;
      if (visible !== shown) {
        shown = visible;
        screen.classList.toggle('idle', !visible); // nothing blinks out of sight
      }
      move(dt, time, snap);
      const now = Math.round(place);
      for (const { typing } of windows.slice(0, Math.max(0, now))) if (!typing.done) typing.finish();
      const typing = windows[now]?.typing;
      if (typing && !typing.done && visible && Math.abs(place - now) < IN_PLACE) {
        if (snap) typing.finish();
        else {
          typing.show(typing.typed + dt * LETTERS_PER_SECOND, true);
          this.typing = true;
          if (typing.done) typing.finish();
        }
      }
      screen.classList.toggle('busy', this.typing);
    },
    resize: measure,
    /** Which window is where, for the browser tests. */
    inspect: () => ({ place, settled: speed === 0 && Number.isInteger(place) }),
    dispose() {
      clearInterval(ticking);
      watcher.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
      list.innerHTML = original;
      for (const part of [bar, index, icons]) part.remove();
      section.classList.remove('has-desktop');
      screen.className = 'log';
    }
  };
}

/** The screen goes dark as he shuts the lid. */
export const screenOpacity = (time: number, calm: boolean) => (calm ? 1 : 1 - ease(time, 5.03, 5.09));
