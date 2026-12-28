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
  /** The work log as bent glass. Without it the panel is solid navy */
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

const SLOW_FRAME = 22;
const WINDOW = 2000;
const FEWEST_FRAMES = 4;
/** Lowering quality has to save at least this share of a frame to have been worth it. */
const WORTHWHILE = 0.1;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/**
 * Watches frame times and steps the quality down when they stay slow. If even the lowest level
 * is no faster, the drawing was not the problem (iPhones in low power mode run at 30 frames a
 * second, for one), so it goes back to where it started and stops watching.
 */
export function createQualityWatch(start: QualityName, change: (name: QualityName) => void) {
  let level = QUALITY_ORDER.indexOf(start);
  let frames: number[] = [];
  let time = 0;
  let startMedian = 0;
  let watching = true;

  const reset = () => {
    frames = [];
    time = 0;
  };
  const go = (next: number) => {
    level = next;
    change(QUALITY_ORDER[level]);
  };

  return {
    /** Forget what was measured, for example after the tab was hidden. */
    reset,
    frame(milliseconds: number) {
      if (!watching) return;
      frames.push(milliseconds);
      time += milliseconds;
      if (time < WINDOW || frames.length < FEWEST_FRAMES) return;
      const now = median(frames);
      reset();
      const lowest = level === QUALITY_ORDER.length - 1;
      if (lowest && startMedian) {
        watching = false;
        if (now > startMedian * (1 - WORTHWHILE)) go(QUALITY_ORDER.indexOf(start));
      } else if (now > SLOW_FRAME && !lowest) {
        startMedian ||= now;
        go(level + 1);
      }
    }
  };
}
