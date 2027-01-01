// The windows a visitor opens on the laptop: a folder with all projects, and one window for each.
// They grow out of what was pressed, can be dragged by their title bar, and go back where they
// came from. Their content is written by ProjectWindows.astro and waits in a <template>, so the
// pictures only load when a window opens.
import { clamp } from '../../math';
import { shrinkToFit } from './fit';
import { fileIcon, FILE_COLOURS } from './icons';
import { element } from './typing';
import './projects.css';

const FOLDER = 'folder-window';
/** Share of a window's width that stays on the screen, however far it is dragged. */
const STAYS = 0.4;
/** New windows open a little further down and right, this many times before starting over. */
const STEPS = 4;
/** Shift and an arrow key move the focused window this many pixels. */
const KEY_STEP = 24;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
};
/** How they open: a spring that goes a little too far, as a CSS easing. */
const SPRING = { stiffness: 15.5, damping: 0.66, length: 1.05, points: 40 };

function springEasing({ stiffness, damping, length, points }: typeof SPRING) {
  const swing = Math.sqrt(1 - damping * damping) * stiffness;
  const values = Array.from({ length: points }, (_, i) => {
    const t = (i / points) * length;
    const wave = Math.cos(swing * t) + ((damping * stiffness) / swing) * Math.sin(swing * t);
    return (1 - Math.exp(-damping * stiffness * t) * wave).toFixed(4);
  });
  return `linear(${values.join()},1)`;
}

interface Opened {
  root: HTMLElement;
  titlebar: HTMLElement;
  body: HTMLElement;
  /** What it was opened from. */
  source: HTMLElement;
  x: number;
  y: number;
  layer: number;
  open: boolean;
}

/** `home` is the icon on the desktop: windows go back there when their own icon is gone. */
export function createProjects(screen: HTMLElement, home: HTMLElement, contents: DocumentFragment) {
  const space = element('div', 'apps');
  const windows = new Map<string, Opened>();
  let highest = 1;
  screen.append(space);
  if (CSS.supports('transition-timing-function', 'linear(0, 1)')) {
    screen.style.setProperty('--spring', springEasing(SPRING));
  }

  const opened = () => [...windows.values()].filter(({ open }) => open);
  const front = () => opened().sort((a, b) => b.layer - a.layer)[0] as Opened | undefined;
  /** The screen lies on the lid, so its pixels are not the page's. */
  const scale = () => screen.offsetWidth / screen.getBoundingClientRect().width;

  function markFront() {
    const first = front();
    for (const each of windows.values()) each.root.classList.toggle('front', each === first);
    screen.classList.toggle('has-apps', Boolean(first));
  }

  function raise(window: Opened) {
    window.layer = ++highest;
    window.root.style.zIndex = String(highest);
    markFront();
  }

  /** It grows out of `source`, or shrinks into it. */
  function startFrom({ root }: Opened, source: HTMLElement) {
    const area = screen.getBoundingClientRect();
    const box = (source.isConnected && source.offsetWidth ? source : home).getBoundingClientRect();
    const x = (box.x + box.width / 2 - area.x) * scale();
    const y = (box.y + box.height / 2 - area.y) * (screen.offsetHeight / area.height);
    root.style.setProperty('--from-x', `${x - root.offsetLeft - root.offsetWidth / 2}px`);
    root.style.setProperty('--from-y', `${y - root.offsetTop - root.offsetHeight / 2}px`);
  }

  /** Moves it, but never so far that its title bar cannot be reached. */
  function moveTo(window: Opened, x: number, y: number) {
    const { root, titlebar } = window;
    const { offsetLeft: left, offsetTop: top, offsetWidth: width } = root;
    window.x = clamp(x, -left - width * (1 - STAYS), screen.offsetWidth - left - width * STAYS);
    window.y = clamp(y, -top, screen.offsetHeight - top - titlebar.offsetHeight * 2);
    root.style.setProperty('--moved-x', `${window.x}px`);
    root.style.setProperty('--moved-y', `${window.y}px`);
  }

  function close(window: Opened, giveFocusBack = true) {
    if (!window.open) return;
    const { root, source } = window;
    window.open = false;
    startFrom(window, source);
    root.classList.remove('up');
    root.inert = true;
    markFront();
    if (!giveFocusBack) return;
    const next = front()?.root ?? (source.isConnected ? source : home);
    next.focus({ preventScroll: true });
  }

  function letDrag(window: Opened) {
    const { root, titlebar } = window;
    titlebar.addEventListener('pointerdown', (down) => {
      if (down.button || (down.target as Element).closest('button')) return;
      const ratio = scale();
      const [fromX, fromY] = [window.x, window.y];
      const drag = (move: PointerEvent) =>
        moveTo(
          window,
          fromX + (move.clientX - down.clientX) * ratio,
          fromY + (move.clientY - down.clientY) * ratio
        );
      const stop = () => {
        root.classList.remove('dragged');
        titlebar.removeEventListener('pointermove', drag);
      };
      titlebar.setPointerCapture(down.pointerId);
      root.classList.add('dragged');
      titlebar.addEventListener('pointermove', drag);
      titlebar.addEventListener('lostpointercapture', stop, { once: true });
    });
    root.addEventListener('keydown', (event) => {
      const arrow = ARROWS[event.key];
      if (!arrow || !event.shiftKey || event.target !== root) return;
      event.preventDefault();
      moveTo(window, window.x + arrow[0] * KEY_STEP, window.y + arrow[1] * KEY_STEP);
    });
  }

  function create(name: string, kind: string, content: Node, source: HTMLElement): Opened {
    const root = element('section', `window app ${kind}`);
    const titlebar = element('div', 'titlebar');
    const lights = element('span', 'lights');
    const shut = element('button', 'shut');
    const body = element('div', 'body');
    shut.setAttribute('aria-label', `Close ${name}`);
    lights.append(shut, element('i'), element('i'));
    titlebar.append(lights, element('span', 'filename', name));
    body.append(content);
    root.append(titlebar, body);
    root.tabIndex = -1;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', name);
    const projects = windows.size - Number(windows.has(FOLDER));
    root.style.setProperty('--step', String(kind === FOLDER ? 0 : 1 + (projects % STEPS)));
    space.append(root);
    const window = { root, titlebar, body, source, x: 0, y: 0, layer: 0, open: false };
    shut.addEventListener('click', () => close(window));
    root.addEventListener('pointerdown', () => window.open && raise(window));
    letDrag(window);
    return window;
  }

  function show(id: string, name: string, kind: string, source: HTMLElement, content: () => Node) {
    const window = windows.get(id) ?? create(name, kind, content(), source);
    windows.set(id, window);
    window.source = source;
    if (!window.open) {
      shrinkToFit(window.root, window.body);
      startFrom(window, source);
      window.root.inert = false;
      window.open = true;
      window.root.getBoundingClientRect(); // so it starts from there
      window.root.classList.add('up');
    }
    raise(window);
    window.root.focus({ preventScroll: true });
  }

  function folder() {
    const icons = document.createDocumentFragment();
    [...contents.querySelectorAll('article')].forEach((project, i) => {
      const name = project.querySelector('h3')!.textContent!;
      const icon = element('button', 'project-icon');
      const label = element('span');
      // A web address breaks before its dots, not in the middle of "com"
      name.split(/(?=\.)/).forEach((part, k) => label.append(...(k ? [element('wbr')] : []), part));
      icon.append(fileIcon(FILE_COLOURS[i % FILE_COLOURS.length]), label);
      icon.addEventListener('click', () =>
        show(project.dataset.project!, name, 'project', icon, () => project.cloneNode(true))
      );
      icons.append(icon);
    });
    return icons;
  }

  function onKey(event: KeyboardEvent) {
    const { target } = event;
    const window = front();
    // Elsewhere on the page Escape belongs to the menu and the dialogs
    const ours = target === document.body || screen.contains(target as Node);
    if (event.key === 'Escape' && window && ours) close(window);
  }
  document.addEventListener('keydown', onKey);

  return {
    openFolder: () => show(FOLDER, home.textContent!, FOLDER, home, folder),
    get open() {
      return opened().length > 0;
    },
    closeAll() {
      const hadFocus = space.contains(document.activeElement);
      for (const window of opened()) {
        window.source = home;
        close(window, false);
      }
      if (hadFocus) home.focus({ preventScroll: true });
    },
    /** After a change of size they may be out of reach, or too small for their text. */
    resize() {
      for (const window of opened()) {
        moveTo(window, window.x, window.y);
        shrinkToFit(window.root, window.body);
      }
    },
    dispose() {
      document.removeEventListener('keydown', onKey);
      space.remove();
    }
  };
}
