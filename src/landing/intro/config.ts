// The greeting's look and timing. Seconds, unless it says otherwise.

export const TIMES = {
  /** Dots fly together into him */
  gather: 1.15,
  /** The liquid crosses the screen, once the dots are in place and the 3D is ready */
  liquid: 1.15,
  /** After the liquid sets off, he starts to wave */
  waveAfter: 0.6,
  wave: 1.7,
  /** Something the visitor does ends the wave this softly */
  waveStops: 0.3
} as const;

export const DOTS = {
  /** Rows of dots on the screen, and how much smaller phones make them */
  rows: 180,
  tall: 0.6,
  /** How far away a dot starts, in dots, and how much wider than high they are scattered */
  from: 30,
  to: 180,
  spread: 1.6,
  /** Shares of `TIMES.gather`: the last dot sets off, and how long one is on its way */
  lastLeaves: 0.5,
  travels: 0.5
} as const;

/** Shares of the screen's width: how far the blue and the finished page follow the yellow edge. */
export const LIQUID = { yellow: 0, blue: 0.07, page: 0.36 } as const;

/** Metres from his shoulder, and radians. */
export const WAVE = {
  up: 0.13,
  forward: 0.17,
  /** How far out, how far to the side with each swing, and how far the fingers lean along */
  wide: { out: 0.115, swing: 0.035, lean: 0.36 },
  /** Phones: closer, so the hand stays on the screen */
  tall: { out: 0.075, swing: 0.02, lean: 0.2 },
  swings: 3,
  elbow: [-0.75, -1, -0.15],
  /** How far his fingers stretch: 1 is as he was modelled */
  fingers: 0.85,
  head: { tilt: -0.09, turn: -0.05 }
} as const;
