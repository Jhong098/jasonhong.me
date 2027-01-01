// How sharp the 3D picture is. Two limits: graphics memory, worked out up front, and speed,
// measured while the page runs. Later steps also read the level to leave out costly effects.

export type QualityName = 'high' | 'medium' | 'low';

export interface Quality {
  name: QualityName;
  maxPixelRatio: number;
  /** Smooths edges. Multiplies the memory of the main picture */
  samples: number;
  /** Most memory the main picture may take */
  maxBytes: number;
  /** The menu as frosted glass. Without it the menu is solid */
  glass: boolean;
}

const MB = 1_000_000;

export const QUALITY: Record<QualityName, Quality> = {
  high: { name: 'high', maxPixelRatio: 1.75, samples: 4, maxBytes: 120 * MB, glass: true },
  medium: { name: 'medium', maxPixelRatio: 1.25, samples: 2, maxBytes: 50 * MB, glass: true },
  low: { name: 'low', maxPixelRatio: 1, samples: 0, maxBytes: 16 * MB, glass: false }
};

/** From best to worst. */
export const QUALITY_ORDER: readonly QualityName[] = ['high', 'medium', 'low'];

const COLOUR_BYTES = 4;
const DEPTH_BYTES = 4;

/** Memory of the main picture: every sample has colour and depth, plus the finished image. */
export const bytesPerPixel = (samples: number) =>
  Math.max(1, samples) * (COLOUR_BYTES + DEPTH_BYTES) + (samples ? COLOUR_BYTES : 0);

/** Drawing buffer pixels per CSS pixel. */
export function pixelRatio(quality: Quality, width: number, height: number, devicePixels: number) {
  const affordable = Math.sqrt(quality.maxBytes / bytesPerPixel(quality.samples) / (width * height));
  return Math.min(devicePixels, quality.maxPixelRatio, affordable);
}

/** Milliseconds a frame: slower than this steps down one level, much slower goes to the lowest. */
const SLOW_FRAME = 22;
const FAR_TOO_SLOW = 45;
/** Judged after this many milliseconds of drawing. */
const WINDOW = 1000;
const FEWEST_FRAMES = 4;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/**
 * Watches frame times and lowers the quality as soon as they stay slow. It never raises it again:
 * a picture that keeps changing is worse than a plainer one.
 */
export function createQualityWatch(start: QualityName, change: (name: QualityName) => void) {
  const lowest = QUALITY_ORDER.length - 1;
  let level = QUALITY_ORDER.indexOf(start);
  let frames: number[] = [];
  let time = 0;

  const reset = () => {
    frames = [];
    time = 0;
  };

  return {
    /** Forget what was measured, for example after the tab was hidden. */
    reset,
    frame(milliseconds: number) {
      if (level === lowest) return;
      frames.push(milliseconds);
      time += milliseconds;
      if (time < WINDOW || frames.length < FEWEST_FRAMES) return;
      const now = median(frames);
      reset();
      if (now <= SLOW_FRAME) return;
      level = now > FAR_TOO_SLOW ? lowest : level + 1;
      change(QUALITY_ORDER[level]);
    }
  };
}
