// The renderer: size, quality, frame loop and a lost graphics context. Knows nothing about what
// is drawn.
import { WebGLRenderer } from 'three';
import { createQualityWatch, pixelRatio, QUALITY, type Quality, type QualityName } from './quality';
import type { Viewport } from './types';

export interface StageEvents {
  /** `seconds` since the last frame, not capped */
  onFrame(seconds: number): void;
  onResize(viewport: Viewport, quality: Quality): void;
  /** The page goes back to its plain layout */
  onContextLost(): void;
}

/** Returns null when WebGL is unavailable. */
export function createStage(canvas: HTMLCanvasElement, signal: AbortSignal) {
  let renderer: WebGLRenderer;
  try {
    // Edges are smoothed in the compositor's own target, so not here as well.
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true });
  } catch {
    return null;
  }

  let quality = QUALITY.high;
  let events: StageEvents | undefined;

  function resize() {
    // The element's size, not the window's: on phones it does not change as the address bar hides.
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(pixelRatio(quality, width, height, devicePixelRatio));
    renderer.setSize(width, height, false);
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

  let pinned = false;
  const setQuality = (name: QualityName) => {
    quality = QUALITY[name];
    resize();
  };
  const watch = createQualityWatch(quality.name, setQuality);

  canvas.addEventListener('webglcontextlost', () => events?.onContextLost(), { signal });
  signal.addEventListener('abort', () => {
    renderer.setAnimationLoop(null);
    renderer.dispose();
  });

  return {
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
      let last = performance.now();
      document.addEventListener(
        'visibilitychange',
        () => {
          last = performance.now();
          watch.reset();
        },
        { signal }
      );
      renderer.setAnimationLoop((now) => {
        const milliseconds = Math.max(0, now - last);
        last = now;
        if (!pinned) watch.frame(milliseconds);
        events?.onFrame(milliseconds / 1000);
      });
    }
  };
}

export type Stage = NonNullable<ReturnType<typeof createStage>>;
