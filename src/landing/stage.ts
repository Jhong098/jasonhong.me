// The renderer: size, quality, frame loop and a lost graphics context. Knows nothing about what
// is drawn.
import { WebGLRenderer } from 'three';
import { createQualityWatch, pixelRatio, QUALITY, type Quality, type QualityName } from './quality';
import { STAGE } from './config/stage';
import type { Device } from './device';
import type { Viewport } from './types';

export interface StageEvents {
  /** `seconds` since the last frame, not capped */
  onFrame(seconds: number): void;
  /** Nothing of the picture can be seen, so nothing has to be drawn */
  covered(): boolean;
  /** Still on the way to where the visitor scrolled */
  moving(): boolean;
  onResize(viewport: Viewport, quality: Quality): void;
  /** The page goes back to its plain layout */
  onContextLost(): void;
}

/** After any of these the page draws again. Scrolling inside a dialog counts too, but is covered. */
const WAKES = [
  'pointermove', 'pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown', 'focusin', 'resize',
  'close', 'click', 'popstate'
];

/** The visitor asked their browser to load less. */
const savesData = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Returns null when WebGL is unavailable. */
export function createStage(canvas: HTMLCanvasElement, device: Device, calm: boolean, signal: AbortSignal) {
  let renderer: WebGLRenderer;
  try {
    // Edges and depth are handled in the compositor's own target, so not here as well.
    renderer = new WebGLRenderer({ canvas, antialias: false, depth: false, alpha: true });
  } catch {
    return null;
  }

  // Asking makes the page wait until the graphics card has read the whole shader
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  let quality = QUALITY[device.quality];
  let events: StageEvents | undefined;
  /** Memory, not the screen, decides how sharp the picture is */
  let capped = false;

  function resize() {
    // The element's size, not the window's: on phones it does not change as the address bar hides.
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = pixelRatio(quality, width, height, devicePixelRatio);
    capped = ratio < Math.min(quality.maxPixelRatio, devicePixelRatio);
    renderer.setDrawingBufferSize(width, height, ratio);
    events?.onResize(
      {
        width,
        height,
        bufferWidth: canvas.width,
        bufferHeight: canvas.height,
        tall: width < height
      },
      quality
    );
  }

  const { restsAfter: rests } = STAGE;
  const restsAfter = 1000 * (calm ? rests.calm : device.touch ? rests.touch : rests.mouse);
  let loop: ((now: number) => void) | null = null;
  let running = false;
  let lastSign = 0;
  let last = 0;

  /** The visitor did something, or there is something new to show. */
  function wake() {
    lastSign = performance.now();
    if (running || !loop || document.hidden) return;
    running = true;
    last = lastSign;
    watch.reset();
    renderer.setAnimationLoop(loop);
  }
  function rest() {
    running = false;
    renderer.setAnimationLoop(null);
  }

  let pinned = false;
  const setQuality = (name: QualityName) => {
    quality = QUALITY[name];
    resize();
    wake();
  };
  const watch = createQualityWatch(quality.name, setQuality);

  canvas.addEventListener('webglcontextlost', () => events?.onContextLost(), { signal });
  signal.addEventListener('abort', () => {
    renderer.setAnimationLoop(null);
    renderer.dispose();
  });

  const stage = {
    renderer,
    get quality() {
      return quality;
    },
    /** Keeps one level whatever the speed. */
    pin(name: QualityName) {
      pinned = true;
      setQuality(name);
    },
    /** Reports the size straight away. Frames begin with `start`. */
    connect(next: StageEvents) {
      events = next;
      addEventListener('resize', resize, { signal });
      resize();
    },
    start() {
      const options = { signal, passive: true, capture: true };
      for (const type of WAKES) addEventListener(type, wake, options);
      document.addEventListener(
        'visibilitychange',
        () => (document.hidden ? rest() : wake()),
        { signal }
      );
      loop = (now) => {
        if (events?.covered()) return rest();
        if (now - lastSign > restsAfter && !events?.moving()) return rest();
        const milliseconds = Math.max(0, now - last);
        last = now;
        if (!pinned) watch.frame(milliseconds);
        events?.onFrame(milliseconds / 1000);
        stage.onDrawn?.(milliseconds);
      };
      wake();
    },
    wake,
    /** How many pieces to get ready ahead of time whenever the browser is idle. */
    spare: () => (capped || savesData() ? 0 : quality.name === 'low' ? 1 : Infinity),
    /** False while nothing is drawn. */
    get running() {
      return running;
    },
    /** Told the time since the frame before, after each frame. For the readout. */
    onDrawn: null as ((milliseconds: number) => void) | null
  };
  return stage;
}

export type Stage = NonNullable<ReturnType<typeof createStage>>;
