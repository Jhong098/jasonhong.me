// Values settled by eye in the prototype, and limits that keep slow devices safe.
// Distances are metres. Rates are per second; see `approach` in math.ts.

export const STAGE = {
  fov: 24,
  near: 0.05,
  far: 50,
  /** Longest step one frame may take, in seconds. Slow browsers run in slow motion. */
  maxFrameTime: 0.05,
  scrollRate: 7,
  pointerRate: 6,
  /** Jumps longer than this fade through a cut instead of flying past every section. */
  cutDistance: 2.2,
  calmCutDistance: 0.01,
  cutSeconds: 0.17,
  /**
   * Seconds without a sign of the visitor until drawing stops, to spare the battery. He stands
   * still until something moves again. With reduced motion there is little to wait for.
   */
  restsAfter: { mouse: 20, touch: 8, calm: 1.5 }
} as const;

export const LIGHT = {
  room: 0.42,
  sun: { colour: '#fff4e6', strength: 1.45, position: [-2, 4, 4] },
  /** Moves with the camera, so his face is never dark */
  fill: { colour: '#ffffff', strength: 0.45, position: [0.5, 0.3, 1] }
} as const;

/** The laptop on his lap: hinge position and the angle of the open lid, in radians. */
export const LID = { width: 0.34, height: 0.215, y: 0.305, z: 0.445, open: 0.42 } as const;

/** His eyes while he sits. */
export const EYES = [0, 0.75, 0.135] as const;
/** What we look at when he turns to the cat. */
export const CAT = [0.5, 0.25, 0.12] as const;

/** The name behind him. Sizes and places are shares of the screen. */
export const NAME = {
  width: 0.94,
  height: { wide: 0.42, tall: 0.34 },
  top: { wide: 0.085, tall: 0.09 },
  /** It leaves upwards as the camera backs away */
  leaves: { from: 0.05, to: 0.6, screens: 0.45 }
} as const;
