// The greeting: dots gather into him, liquid brings the colour and the name, then he waves.
//
// The first two happen on a canvas that covers the finished page, so nothing below has to know,
// and the still picture has loaded as early as without them. `data-intro` on <html> says where it
// is: LandingLayout sets it before the first paint, and landing.css takes the cover away after
// four seconds even if no script arrives.
import { PALETTE } from '../palette';
import { TIMES } from './config';
import { createDots, type Dots } from './dots';
import { drawLiquid } from './liquid';

type Stage = 'dots' | 'liquid' | 'wave';

export interface Intro {
  /** The page below is finished. `plain`: slow devices get no liquid */
  ready(plain: boolean): void;
  /** The greeting still runs, so other work can wait. */
  playing(): boolean;
  /** He should be waving. */
  waving(): boolean;
  /** The visitor did something meanwhile: he should stop. */
  interrupted(): boolean;
  /** Ends it at once, wherever it is. */
  end(): void;
}

const root = document.documentElement;
/** The press that ends the greeting does nothing else, such as changing his outfit. Links work. */
function swallowClick() {
  const once = new AbortController();
  const options = { capture: true, signal: once.signal };
  addEventListener('pointerdown', () => once.abort(), options); // the next press is a new one
  addEventListener(
    'click',
    (event) => {
      once.abort();
      if (!(event.target as Element).closest?.('a, button')) event.stopImmediatePropagation();
    },
    options
  );
}
/** Any of these takes the visitor straight to the page. */
const SKIPS = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
/** Sharper than this costs more than it shows. */
const MOST_PIXELS = 2;

export function createIntro(): Intro | null {
  const cover = document.querySelector<HTMLCanvasElement>('canvas.intro');
  const still = document.querySelector<HTMLImageElement>('.poster img');
  if (!root.dataset.intro || !cover || !still) return null;
  const context = cover.getContext('2d');
  const controller = new AbortController();
  const { signal } = controller;

  let stage: Stage | null = 'dots';
  let dots: Dots | null = null;
  let gathering = 0;
  let sweeping = 0;
  let inPlace = false;
  let ready = false;
  let plain = false;
  let interrupted = false;

  const enter = (next: Stage) => {
    stage = next;
    root.dataset.intro = next;
  };
  function end() {
    if (!stage) return;
    stage = null;
    delete root.dataset.intro;
    controller.abort();
    cover!.width = 0; // frees its memory now
    cover!.remove();
  }

  function skip({ type }: Event) {
    if (interrupted) return;
    if (type === 'pointerdown') swallowClick();
    if (stage === 'wave') interrupted = true;
    else end();
  }

  function frame(now: number) {
    if (!stage || stage === 'wave') return;
    requestAnimationFrame(frame);
    if (!dots) return;
    gathering ||= now;
    const gathered = (now - gathering) / 1000 / TIMES.gather;
    if (stage === 'dots') {
      if (!inPlace) dots.draw(context!, Math.min(1, gathered));
      inPlace = gathered >= 1;
      if (!inPlace || !ready) return;
      if (plain) return enter('wave');
      cover!.style.animation = 'none'; // the four seconds no longer count
      sweeping = now;
      enter('liquid');
    }
    const swept = (now - sweeping) / 1000 / TIMES.liquid;
    if (swept >= 1) return enter('wave');
    dots.draw(context!, 1);
    drawLiquid(context!, swept);
  }

  async function begin() {
    if (!context) return end();
    await still!.decode();
    if (!stage) return;
    if (!still!.clientWidth) return end(); // the live avatar is there already
    const scale = Math.min(devicePixelRatio, MOST_PIXELS);
    cover!.width = Math.round(cover!.clientWidth * scale);
    cover!.height = Math.round(cover!.clientHeight * scale);
    dots = createDots(still!, cover!, PALETTE.ink, PALETTE.paper);
    requestAnimationFrame(frame);
  }

  if (scrollY > 0) end();
  else {
    const options = { signal, passive: true, capture: true };
    for (const type of SKIPS) addEventListener(type, skip, options);
    for (const type of ['resize', 'pagehide']) addEventListener(type, end, { signal });
    cover.addEventListener('animationend', end, { signal });
    begin().catch(end);
  }

  return {
    ready(isPlain) {
      ready = true;
      plain = isPlain;
    },
    playing: () => stage !== null,
    waving: () =>
      stage === 'wave' ||
      (stage === 'liquid' && performance.now() - sweeping > TIMES.waveAfter * 1000),
    interrupted: () => interrupted,
    end
  };
}
