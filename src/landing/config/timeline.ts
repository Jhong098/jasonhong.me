// Where everything happens. Positions are on the timeline, not the scroll bar: one unit is one
// screen of scrolling, except in SLOW_ZONES. scroll.ts converts between the two.
import type { OutfitId } from '../outfits';

/** The last position. The closing section follows it. */
export const TIMELINE_END = 13.85;

/** Stretches where the page scrolls further for the same distance on the timeline. */
export const SLOW_ZONES = [
  { from: 0.3, to: 2.7, speed: 0.5 }, // the opening
  { from: 5, to: 6, speed: 0.5 } // the turn to the cat
] as const;

/** Reduced motion shows only these positions, one still per section. */
export const REST_POINTS = [0, 3, 6.25, 10, 12.4] as const;

/** Where each section's text is on show, by outfit id. */
export const PANELS = [
  { from: 1.62, to: 5.1 },
  { from: 5.88, to: 6.85 },
  { from: 7.4, to: 10.3 },
  { from: 10.95, to: Infinity }
] as const;

/** Where links and the keyboard land in each section, by outfit id. */
export const SECTION_START: Record<OutfitId, number> = { 0: 2.3, 1: 6.2, 2: 7.85, 3: 11.4 };

/** Where things change. Scrolling back, they change again BACKTRACK earlier, so nothing flickers. */
export const TRIGGERS = {
  leaveHero: 0.3,
  sit: 0.6,
  blue: 0.62,
  headphones: 0.72,
  turnToCat: 5.43,
  paint: 7.15,
  yellow: 7.2,
  beret: 7.45,
  travelGear: 10.5,
  walk: 10.65,
  pink: 10.7
} as const;

export const BACKTRACK = 0.08;
/** Closer together where the change is hidden from view or the visitor would notice the gap. */
export const BACKTRACK_SIT = 0.03;
export const BACKTRACK_TURN = 0.03;

/** Walking past the trip's landmarks. */
export const WALK = {
  /** Scrolling counts as walking from here, just before he sets off */
  readyFrom: 10.6,
  from: 10.95,
  /** Metres walked by the end of the page */
  distance: 15.1,
  /** Metres a second at which the walk plays at its own speed */
  naturalSpeed: 1.15,
  /** How fast his pace follows the scrolling, per second */
  paceRate: 6,
  minPace: 0.7,
  maxPace: 2.2,
  /** Seconds he keeps walking after the scrolling stops */
  stopsAfter: 0.3
} as const;

export interface CameraKey {
  at: number;
  /** Degrees round him; 0 is in front */
  orbit: number;
  /** Metres of him that fit the height of the screen */
  view: number;
  /** Height the camera looks at, and its own height, in metres */
  lookY: number;
  cameraY: number;
  /** Where he stands on a wide screen, 0 left to 1 right */
  x: number;
  /** 1 follows his head */
  headLock: number;
  /** Metres the camera has moved to his left */
  slide: number;
}

const key = (
  at: number, orbit: number, view: number, lookY: number, cameraY: number,
  x: number, headLock: number, slide: number
): CameraKey => ({ at, orbit, view, lookY, cameraY, x, headLock, slide });

const PAINTER_SIDE = 60;

/** The camera eases from each line to the next. In Engineer, scene/camera.ts takes over. */
//    at     orbit         view  lookY cameraY x    lock slide
export const CAMERA_PATH: readonly CameraKey[] = [
  // landing
  key(0,     0,            0.95, 1.36, 1.42, 0.5,  0, 0),
  key(0.3,   0,            0.95, 1.36, 1.42, 0.5,  0, 0),
  // back up while he sits down, puts his headphones on and opens the laptop
  key(0.64,  10,           1.95, 0.74, 0.9,  0.5,  0, 0),
  key(0.92,  16,           1.42, 0.56, 0.74, 0.5,  0, 0),
  key(1.28,  24,           1.3,  0.5,  0.72, 0.5,  0, 0),
  // Engineer
  key(5.1,   24,           1.3,  0.5,  0.72, 0.5,  0, 0),
  // Cat
  key(5.2,   13,           1.5,  0.47, 0.62, 0.25, 0, 0),
  key(5.85,  13,           1.5,  0.47, 0.62, 0.25, 0, 0),
  key(6.65,  9,            1.5,  0.47, 0.62, 0.25, 0, 0),
  // Painter: he stays to the right and the left side is free
  key(7.65,  PAINTER_SIDE, 2.2,  1,    1.1,  0.5,  0, 0.9),
  key(8,     PAINTER_SIDE, 2.2,  1,    1.1,  0.5,  0, 0.9),
  key(10.15, PAINTER_SIDE, 2.2,  1,    1.1,  0.5,  0, 0.9),
  // Traveller
  key(11.25, -50,          2.4,  0.95, 0.6,  0.27, 0, 0),
  key(13.85, -53,          2.4,  0.95, 0.6,  0.27, 0, 0)
];
