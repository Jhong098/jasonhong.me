// Values settled by eye in prototype C. Rates are per second, used as 1 - exp(-rate * dt).

/** Cut-out pixels per world unit. Puts the avatar's head exactly on the photo's head. */
export const PIXELS_PER_UNIT = 500;

/** Size of the photo cut-out, in pixels. */
export const PHOTO = { width: 1512, height: 1635 } as const;

export const RENDER = {
  fov: 28,
  maxPixelRatio: 2,
  /** Longest step one frame may simulate, in seconds. Slow browsers run in slow motion. */
  maxFrameTime: 0.05
} as const;

export const LIQUID = {
  textureWidth: 320,
  textureHeight: 200,
  /** Brush radius as a share of screen height */
  radius: { landscape: 0.2, portrait: 0.15, extraAtSpeed: 0.07 },
  /** Higher disappears sooner */
  fadeRate: 0.7,
  /** How closely the brush follows the cursor. Lower feels heavier */
  followRate: 13,
  smear: 0.7,
  /** Edge roughness. Background, name and photo must share it or the edge breaks at his outline */
  edgeNoise: 0.36
} as const;

/** Scroll distances are in viewport heights. */
export const SCROLL = {
  takeoverStart: 0.08,
  takeoverLength: 1.45,
  smoothingRate: 7,
  /** A section is active once its marker rises above this share of the viewport */
  sectionLine: 0.55
} as const;

/** Points on takeover progress, 0 to 1. */
export const TAKEOVER = {
  heroEnds: 0.02,
  photoCovered: 0.62,
  cameraPullsBack: 0.66,
  sectionsBegin: 0.9
} as const;
